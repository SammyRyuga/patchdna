from pathlib import PurePosixPath

from starlette.exceptions import HTTPException
from starlette.staticfiles import StaticFiles


class FrontendFiles(StaticFiles):
    """Serve the Vite build and route browser deep links to its entry point."""

    async def get_response(self, path, scope):
        # StaticFiles normalizes paths using the host OS.
        route = PurePosixPath(path.replace("\\", "/"))
        namespace = route.parts[0] if route.parts else ""
        if namespace == "api":
            raise HTTPException(404)

        try:
            response = await super().get_response(path, scope)
        except HTTPException as exc:
            if exc.status_code != 404 or namespace == "assets" or route.suffix or route.name.startswith("."):
                raise
            response = await super().get_response("index.html", scope)

        if response.headers.get("content-type", "").startswith("text/html"):
            response.headers["Cache-Control"] = "no-cache"
        return response
