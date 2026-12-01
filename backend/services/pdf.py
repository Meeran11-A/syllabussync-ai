import fitz

class ScannedPdfError(Exception): pass

def extract_text(data: bytes) -> str:
    try:
        doc = fitz.open(stream=data, filetype="pdf")
    except Exception as e:
        raise ValueError("Malformed or unreadable PDF") from e
    text = "\n".join(p.get_text() for p in doc).strip()
    if len(text) < 50:
        raise ScannedPdfError("No selectable text found. This looks like a scanned PDF and needs OCR first.")
    return text
