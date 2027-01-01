import logging
import re

EMAIL_RE = re.compile(r"([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})")


def redact_sensitive(message: str) -> str:
    return EMAIL_RE.sub(r"\1***@\2", message)


class SafeFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        formatted = super().format(record)
        return redact_sensitive(formatted)


def configure_logging() -> logging.Logger:
    logger = logging.getLogger("neuroscan")
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(
            SafeFormatter("%(asctime)s [%(levelname)s] %(name)s: %(message)s")
        )
        logger.addHandler(handler)
    logger.setLevel(logging.INFO)
    return logger


logger = configure_logging()
