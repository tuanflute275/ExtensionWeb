def has_voice(audio_bytes: bytes, sample_rate: int = 16000) -> bool:
    """
    Stub: VAD is disabled in lightweight mode.
    Always returns True to pass audio through (though audio path is not used).
    """
    return True
