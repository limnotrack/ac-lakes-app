# Opens the Auckland lakes app in your web browser.
# Needs R with the httpuv package. In RStudio: open this file and click Source.
# From a terminal:  Rscript start_app.R   (Ctrl+C to stop)
local({
  if (!requireNamespace("httpuv", quietly = TRUE)) install.packages("httpuv")
  here <- tryCatch(dirname(normalizePath(sys.frame(1)$ofile)), error = function(e) NULL)
  if (is.null(here)) { a <- grep("^--file=", commandArgs(FALSE), value = TRUE); here <- if (length(a)) dirname(normalizePath(sub("^--file=", "", a[1]))) else getwd() }
  if (!file.exists(file.path(here, "index.html"))) stop("Run this from the app folder.")
  port <- as.integer(Sys.getenv("APP_PORT", "8770")); url <- sprintf("http://127.0.0.1:%d/", port)
  srv <- httpuv::startServer("127.0.0.1", port, list(
    staticPaths = list("/" = httpuv::staticPath(here, indexhtml = TRUE, fallthrough = FALSE)),
    call = function(req) list(status = 404L, headers = list("Content-Type" = "text/plain"), body = "Not found")))
  assign("stop_app", function() httpuv::stopServer(srv), envir = .GlobalEnv)
  message("Auckland lakes app: ", url, if (interactive()) "   (stop with stop_app())")
  if (!nzchar(Sys.getenv("NO_BROWSER"))) utils::browseURL(url)
  if (!interactive()) repeat httpuv::service(100)
})
