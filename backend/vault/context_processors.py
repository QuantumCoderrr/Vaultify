from django.conf import settings


def vault_globals(request):
    return {
        "VAULT_SESSION_TIMEOUT": settings.SESSION_COOKIE_AGE,
        "VAULT_DEMO_MODE": settings.VAULT_DEMO_MODE,
        "VAULT_DEMO_USERNAME": settings.VAULT_DEMO_USERNAME,
        "VAULT_DEMO_PASSWORD": settings.VAULT_DEMO_PASSWORD,
    }
