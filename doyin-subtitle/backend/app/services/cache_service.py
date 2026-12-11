import hashlib
from cachetools import LRUCache

# Using a simple LRUCache for demo. In production with multiple workers, use Redis.
translation_cache = LRUCache(maxsize=1000)

def get_cache_key(text: str) -> str:
    return hashlib.md5(text.encode('utf-8')).hexdigest()

def get_cached_translation(text: str) -> str:
    key = get_cache_key(text)
    return translation_cache.get(key)

def set_cached_translation(text: str, translation: str):
    key = get_cache_key(text)
    translation_cache[key] = translation
