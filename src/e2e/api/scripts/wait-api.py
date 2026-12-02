"""Wait for authenticated API readiness using the same settings as both test suites."""

import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path


def request_json(url, *, token=None, form=None):
    headers = {}
    if token:
        headers['Authorization'] = f'Bearer {token}'
    data = None
    if form:
        data = urllib.parse.urlencode(form).encode()
        headers['Content-Type'] = 'application/x-www-form-urlencoded'
    request = urllib.request.Request(url, data=data, headers=headers)
    with urllib.request.urlopen(request, timeout=10) as response:
        return json.load(response)


def wait_for(description, operation):
    print(f'Waiting for {description}...', flush=True)
    deadline = time.monotonic() + 600
    while time.monotonic() < deadline:
        pid_file = Path('artifacts/apphost.pid')
        if pid_file.exists():
            try:
                os.kill(int(pid_file.read_text().strip()), 0)
            except ProcessLookupError:
                raise SystemExit('AppHost exited before readiness. See artifacts/apphost.log.')
        try:
            result = operation()
            print(f'{description} is ready.', flush=True)
            return result
        except (urllib.error.URLError, TimeoutError, ValueError, KeyError):
            # Do not log token responses or credentials.
            time.sleep(5)
    raise SystemExit(f'Timed out waiting for {description}. See the AppHost log.')


def main():
    path = Path(__file__).resolve().parents[1] / 'dotnet/ClassifiedAds.ApiIntegrationTests/appsettings.json'
    settings = json.loads(path.read_text(encoding='utf-8-sig'))
    auth = settings['OpenIdConnect']
    login = settings['Login']

    def authenticate():
        discovery = request_json(auth['Authority'].rstrip('/') + '/.well-known/openid-configuration')
        return request_json(discovery['token_endpoint'], form={
            'grant_type': 'password',
            'client_id': auth['ClientId'],
            'client_secret': auth['ClientSecret'],
            'username': login['UserName'],
            'password': login['Password'],
            'scope': login['Scope'],
        })['access_token']

    token = wait_for('Identity Server and seeded user database', authenticate)
    base = settings['WebAPI']['Endpoint'].rstrip('/')
    for route in ['products', 'files', 'configurationgroups', 'users', 'roles', 'auditLogEntries', 'notifications/playgrounds/webpush']:
        wait_for(f'API /{route}', lambda: request_json(f'{base}/api/{route}', token=token))


if __name__ == '__main__':
    main()
