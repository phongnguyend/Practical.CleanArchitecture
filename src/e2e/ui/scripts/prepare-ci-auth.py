"""Configure UI tests from the disposable backend's seeded development account."""

import json
import os
import secrets
import urllib.parse
import urllib.request
from pathlib import Path


def configure():
    settings_path = Path(__file__).resolve().parents[2] / 'api/dotnet/ClassifiedAds.ApiIntegrationTests/appsettings.json'
    settings = json.loads(settings_path.read_text(encoding='utf-8-sig'))
    login = settings['Login']
    values = {
        'E2E_USERNAME': login['UserName'],
        'E2E_PASSWORD': login['Password'],
        'ENCRYPTION_SECRET': secrets.token_hex(32),
    }
    if os.environ.get('E2E_MFA_WRITES') == '1':
        values['E2E_PASSWORD_CLIENT_ID'] = settings['OpenIdConnect']['ClientId']
        values['E2E_PASSWORD_CLIENT_SECRET'] = settings['OpenIdConnect']['ClientSecret']
    if os.environ['E2E_APPS'] in ('blazor-server', 'blazor-wasm'):
        auth = settings['OpenIdConnect']
        discovery_url = auth['Authority'].rstrip('/') + '/.well-known/openid-configuration'
        with urllib.request.urlopen(discovery_url, timeout=30) as response:
            discovery = json.load(response)
        data = urllib.parse.urlencode({
            'grant_type': 'password',
            'client_id': auth['ClientId'],
            'client_secret': auth['ClientSecret'],
            'username': login['UserName'],
            'password': login['Password'],
            'scope': login['Scope'],
        }).encode()
        with urllib.request.urlopen(discovery['token_endpoint'], data=data, timeout=30) as response:
            values['E2E_API_TOKEN'] = json.load(response)['access_token']

    with open(os.environ['GITHUB_ENV'], 'a', encoding='utf-8') as env_file:
        for key, value in values.items():
            if not value or '\n' in value or '\r' in value:
                raise ValueError(f'Invalid CI value for {key}')
            print('::add-mask::' + value.replace('%', '%25'))
            env_file.write(f'{key}={value}\n')


if __name__ == '__main__':
    configure()
