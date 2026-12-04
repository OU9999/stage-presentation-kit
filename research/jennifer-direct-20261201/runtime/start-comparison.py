"""Start or reuse the three loopback presentations used by the comparison."""
from pathlib import Path
import fcntl
import os
import socket
import subprocess
import sys
import time
from urllib.error import URLError
from urllib.request import urlopen

here = Path(__file__).resolve().parent
repo = here.parents[2]
pin = '8392bd99256eaf043a1e15a44cdf817c473033e8'
cache = Path(os.environ.get('JENNIFER_COMPARISON_CACHE',
                            Path.home() / 'Library/Caches/devday-presentation-kit/jennifer-direct-20261201')).resolve()
board = '/research/jennifer-direct-20261201/'
cache.mkdir(parents=True, exist_ok=True)


def ready(url, marker):
    try:
        with urlopen(url, timeout=3) as reply:
            return marker in reply.read().decode('utf-8')
    except (OSError, URLError, UnicodeError):
        return False


def serve(port, route, marker, command):
    url = f'http://127.0.0.1:{port}{route}'
    if ready(url, marker):
        return
    with socket.socket() as sock:
        if sock.connect_ex(('127.0.0.1', port)) == 0:
            raise SystemExit(f'{port}번 포트의 기존 서비스에서 비교 자료를 확인할 수 없습니다.')
    log = cache / f'launch-{port}.log'
    with log.open('ab') as output:
        process = subprocess.Popen(command, cwd=repo, stdin=subprocess.DEVNULL, stdout=output,
                                   stderr=subprocess.STDOUT, start_new_session=True)
    for _ in range(240):
        if ready(url, marker):
            return
        if process.poll() is not None:
            break
        time.sleep(.5)
    raise SystemExit(f'{url} 시작 확인 실패. 로그 파일 {log}')


with (cache / 'start.lock').open('a') as lock:
    fcntl.flock(lock, fcntl.LOCK_EX)
    serve(4321, board, 'JENNIFER × LLM Wiki', [sys.executable, '-m', 'http.server', '4321',
                                               '--bind', '127.0.0.1', '--directory', str(repo)])
    serve(4333, '/slides/japan-2026', 'id="s-mcp-arch"', [str(here / 'start-upstream.sh')])
    variant = cache / 'variant'
    if not variant.exists():
        subprocess.run(['git', 'clone', '--no-checkout', str(cache / 'upstream'), str(variant)], check=True)
        subprocess.run(['git', '-C', str(variant), 'checkout', '--detach', pin], check=True)
    serve(4334, '/slides/llm-wiki-jennifer', 'id="wiki-relationship"',
          [str(here.parent / 'variant/serve.sh'), str(variant)])
print('http://127.0.0.1:4321' + ('/studio/' if '--studio' in sys.argv[1:] else board))
