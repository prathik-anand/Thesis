"""Analysis workflow runner with pipeline routing.

Routes analysis to either LangGraph or CrewAI Flow based on
the PIPELINE_ENGINE feature flag.
"""

from sqlalchemy import select
from app.models.report import AnalysisSession
from app.core.database import AsyncSessionLocal
from app.core.log_stream import stream_manager
from app.services.pipeline_router import get_pipeline_runner


async def _run_langgraph_pipeline(session_id: str, ticker: str) -> dict:
    """Run analysis using the existing LangGraph scatter-gather DAG."""
    from app.graph.graph import app as graph_app

    initial_state = {
        "ticker": ticker,
        "session_id": session_id,
        "messages": [],
        "technical_analysis": {},
        "fundamental_analysis": {},
        "sector_analysis": {},
        "management_analysis": {},
        "final_report": {},
        "errors": [],
    }
    final_state = await graph_app.ainvoke(initial_state)
    return {
        "report": final_state.get("final_report", {}),
        "status": "completed",
        "veto_reasons": None,
    }


async def _run_crewai_pipeline(session_id: str, ticker: str) -> dict:
    """Run analysis using the CrewAI Flow two-phase pipeline."""
    from app.flows.equity_flow import EquityAnalysisFlow

    flow = EquityAnalysisFlow()
    flow.state.ticker = ticker
    flow.state.session_id = session_id

    await flow.kickoff_async()

    status = "completed" if flow.state.status == "completed" else "vetoed"
    veto_reasons = None
    if flow.state.governance and not flow.state.governance.passed:
        veto_reasons = flow.state.governance.veto_reasons

    return {
        "report": flow.state.final_report or {},
        "status": status,
        "veto_reasons": veto_reasons,
    }


async def run_analysis_workflow(session_id: str, ticker: str):
    """Main entry point: run analysis workflow using configured pipeline."""
    print(f"Starting Background Analysis for {ticker} (Session: {session_id})")

    engine = get_pipeline_runner()
    print(f"Using pipeline engine: {engine}")

    async with AsyncSessionLocal() as db:
        try:
            if engine == "crewai":
                result = await _run_crewai_pipeline(session_id, ticker)
            else:
                result = await _run_langgraph_pipeline(session_id, ticker)

            # Update DB with results
            db_result = await db.execute(
                select(AnalysisSession).where(AnalysisSession.id == session_id)
            )
            session_obj = db_result.scalar_one_or_none()

            if session_obj:
                session_obj.status = result["status"]
                session_obj.report_data = result["report"]
                session_obj.summary = result["report"].get("summary", "")
                session_obj.logs = stream_manager.get_logs(session_id)
                session_obj.pipeline_engine = engine
                session_obj.veto_reasons = result.get("veto_reasons")
                await db.commit()

                await stream_manager.broadcast(session_id, "STATUS: COMPLETED")
                stream_manager.clear_logs(session_id)
                print(f"Analysis completed for {ticker} via {engine}")

        except Exception as e:
            print(f"Error in analysis workflow: {str(e)}")
            import traceback
            traceback.print_exc()
            try:
                db_result = await db.execute(
                    select(AnalysisSession).where(AnalysisSession.id == session_id)
                )
                session_obj = db_result.scalar_one_or_none()
                if session_obj:
                    session_obj.status = "failed"
                    await db.commit()
            except Exception:
                pass
