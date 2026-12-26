def estimate_transfer_tax_lacs(engine_cc: float, is_filer: bool = True) -> dict:
    """Approximate Pakistani vehicle transfer/token tax estimate in PKR lacs."""
    if engine_cc <= 1000:
        base_tax = 0.05 if is_filer else 0.15
    elif engine_cc <= 1300:
        base_tax = 0.12 if is_filer else 0.36
    elif engine_cc <= 1600:
        base_tax = 0.25 if is_filer else 0.75
    elif engine_cc <= 1800:
        base_tax = 0.40 if is_filer else 1.20
    elif engine_cc <= 2000:
        base_tax = 0.60 if is_filer else 1.80
    else:
        base_tax = 1.00 if is_filer else 3.00

    return {
        "filer_tax_lacs": round(base_tax, 2),
        "non_filer_tax_lacs": round(base_tax * 3 if is_filer else base_tax, 2),
        "note": "Approximate transfer/withholding fee estimate; verify exact provincial excise rates."
    }