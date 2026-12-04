#!/usr/bin/env python3
"""Failure-only bootstrap metadata; never collect app data or raw log messages."""
import argparse
import json
import os
from pathlib import Path
import re
import signal
import subprocess
import selectors
import time

NAMES = frozenset(('xcodebuild', 'testmanagerd', 'xctest',
                   'maestro-driver-iosUITests-Runner', 'CoreSimulatorService',
                   'com.apple.CoreSimulator.CoreSimulatorService'))
REPORT_LIMIT = 1024 * 1024
COMMAND_LIMIT = 2 * 1024 * 1024
DERIVED = re.compile(r'^maestro_xctestrunner_xcodebuild_output[0-9]+$')


def bounded(command, seconds=6):
    """Cap raw stdout in memory; kill only this command's owned process group."""
    process = subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                               start_new_session=True)
    chunks = bytearray()
    deadline = time.monotonic() + seconds
    selector = selectors.DefaultSelector()
    selector.register(process.stdout, selectors.EVENT_READ)
    try:
        while selector.get_map():
            if time.monotonic() >= deadline:
                return None, 'bounded-command-stopped'
            for key, _ in selector.select(min(.1, max(0, deadline - time.monotonic()))):
                chunk = os.read(key.fd, min(65536, COMMAND_LIMIT + 1 - len(chunks)))
                if not chunk:
                    selector.unregister(key.fileobj)
                    continue
                chunks.extend(chunk)
                if len(chunks) > COMMAND_LIMIT:
                    return None, 'command-output-limit'
        remaining = max(.01, deadline - time.monotonic())
        try:
            code = process.wait(timeout=remaining)
        except subprocess.TimeoutExpired:
            return None, 'bounded-command-stopped'
        if code != 0:
            return None, 'command-exit-' + str(code)
        return chunks.decode('utf-8', errors='replace'), None
    finally:
        selector.close()
        if process.returncode is None:
            # An unreaped leader reserves this identifier for our owned group.
            # Never signal a completed/reaped PID that the host can reuse.
            try:
                os.killpg(process.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
        process.wait(timeout=1)
        process.stdout.close()


def process_rows(value):
    rows = []
    for line in value.splitlines():
        fields = line.split(None, 4)
        if len(fields) != 5 or Path(fields[4]).name not in NAMES:
            continue
        pid, parent, status, elapsed, executable = fields
        if not pid.isdigit() or not parent.isdigit():
            continue
        if not re.fullmatch(r'[A-Za-z+<>=?sNlTXW-]{1,16}', status):
            continue
        if not re.fullmatch(r'[0-9:-]{1,24}', elapsed):
            continue
        rows.append(dict(pid=int(pid), parentPid=int(parent), status=status,
                         elapsed=elapsed, name=Path(executable).name))
    return rows[:32]


def safe_log(entry):
    name = Path(str(entry.get('processImagePath', entry.get('process', '')))).name
    if name not in NAMES:
        return None
    row = {'process': name}
    # No eventMessage/formatString/arguments, raw errors, command lines or environment.
    timestamp = str(entry.get('timestamp', ''))
    if re.fullmatch(r'[0-9TZ: .+\-]{1,64}', timestamp):
        row['timestamp'] = timestamp
    for key in ('processID', 'threadID'):
        if isinstance(entry.get(key), int):
            row[key] = entry[key]
    for key, allowed in {'messageType': {'Default', 'Info', 'Debug', 'Error', 'Fault'},
                         'eventType': {'logEvent', 'traceEvent', 'activityCreateEvent', 'activityTransitionEvent'}}.items():
        if entry.get(key) in allowed:
            row[key] = entry[key]
    message = str(entry.get('eventMessage', ''))
    domains = re.findall(r'\bDomain=([A-Za-z][A-Za-z0-9_.-]{0,100})\s+Code=(-?[0-9]{1,8})\b', message)
    allowed_domains = {'NSCocoaErrorDomain', 'NSPOSIXErrorDomain', 'NSMachErrorDomain',
                       'DTXConnectionErrorDomain', 'DTXMessageChannelErrorDomain',
                       'IDETestOperationsObserverErrorDomain', 'IDETestOperationErrorDomain',
                       'FBSOpenApplicationServiceErrorDomain', 'RBSRequestErrorDomain',
                       'com.apple.CoreSimulator.SimError', 'com.apple.dt.xctest.error'}
    domains = [(domain, code) for domain, code in domains if domain in allowed_domains]
    if domains:
        row['errorDomainsAndCodes'] = [{'domain': domain, 'code': int(code)} for domain, code in domains[:4]]
    # Fixed classifications disclose no application strings or RPC payload.
    signatures = {'No architectures intersection': 'architecture-intersection-empty',
                  'Failed to launch': 'launch-failed', 'Test session failed': 'test-session-failed',
                  'Connection interrupted': 'connection-interrupted',
                  'Connection invalidated': 'connection-invalidated', 'Timed out': 'timeout'}
    row['signatures'] = [label for text, label in signatures.items() if text.lower() in message.lower()]
    return row


def derived_paths(cli, temporary_root):
    root = Path(temporary_root).resolve()
    result = []
    for raw in re.findall(r'-derivedDataPath,\s*([^,\]\r\n]+)', cli):
        candidate = Path(raw.strip())
        if not DERIVED.fullmatch(candidate.name):
            continue
        resolved = candidate.resolve()
        try:
            relative = resolved.relative_to(root)
        except ValueError:
            continue
        # Java creates this directory directly in TMPDIR. No global path discovery.
        if len(relative.parts) != 1 or candidate.is_symlink() or not resolved.is_dir():
            continue
        if resolved not in result:
            result.append(resolved)
    return result[:2]


def xcresult_metadata(derived):
    bundles = []
    for visited, (folder, directories, _) in enumerate(os.walk(derived, followlinks=False)):
        if visited >= 80:
            break
        if len(Path(folder).relative_to(derived).parts) > 4:
            directories[:] = []
            continue
        directories[:] = sorted(name for name in directories if not (Path(folder) / name).is_symlink())[:80]
        for name in list(directories):
            if name.endswith('.xcresult'):
                bundle = Path(folder) / name
                directories.remove(name)  # Never enter, read or copy result bundle contents.
                bundles.append({'relativePath': str(bundle.relative_to(derived)),
                                'directoryModifiedAt': int(bundle.stat().st_mtime)})
                if len(bundles) >= 2:
                    return bundles
    return bundles


def collect(args):
    report = {'schemaVersion': 1, 'scope': 'ios-xctest-bootstrap-metadata-only',
              'originalExitStatus': args.exit_status,
              'xcodebuildExitCode': None,
              'xcodebuildExitCodeReason': 'not-a-direct-child-of-the-harness',
              'rawMessagesAndApplicationDataCollected': False,
              'processStatusAfterFailure': [], 'systemLogMetadata': {}, 'derivedData': []}
    def expired(*_):
        raise TimeoutError()
    signal.signal(signal.SIGALRM, expired)
    signal.setitimer(signal.ITIMER_REAL, 25)
    try:
        processes, error = bounded(['ps', '-axo', 'pid=,ppid=,stat=,etime=,comm='], 2)
        report['processStatusAfterFailure'] = process_rows(processes or '')
        report['processDiagnosticStatus'] = error or 'observed-after-failure-not-exit-status'
        predicate = ' OR '.join('process == "' + name + '"' for name in sorted(NAMES))
        commands = {'host': ['/usr/bin/log', 'show', '--last', '6m', '--style', 'ndjson', '--predicate', predicate],
                    'simulator': ['xcrun', 'simctl', 'spawn', args.simulator, 'log', 'show',
                                  '--last', '6m', '--style', 'ndjson', '--predicate', predicate]}
        for scope, command in commands.items():
            value, error = bounded(command, 6)
            logs = []
            for line in (value or '').splitlines()[:4000]:
                try:
                    row = safe_log(json.loads(line))
                    if row:
                        logs.append(row)
                except (ValueError, TypeError):
                    continue
                if len(logs) >= 500:
                    break
            report['systemLogMetadata'][scope] = {'rows': logs, 'diagnosticStatus': error or 'collected'}
        with Path(args.cli).open('rb') as stream:
            cli = stream.read(1024 * 1024).decode('utf-8', errors='replace')
        for derived in derived_paths(cli, args.temporary_root):
            report['derivedData'].append({'directoryBasename': derived.name,
                                          'xcresults': xcresult_metadata(derived)})
    except TimeoutError:
        report['diagnosticStatus'] = '25-second-collection-budget-exhausted'
    except Exception as error:
        report['diagnosticStatus'] = type(error).__name__  # Not exception text/paths/payload.
    finally:
        signal.setitimer(signal.ITIMER_REAL, 0)
    encoded = json.dumps(report, separators=(',', ':')).encode('utf-8')
    if len(encoded) + 1 > REPORT_LIMIT:
        report['systemLogMetadata'] = {}
        report['diagnosticStatus'] = 'report-size-limit'
        encoded = json.dumps(report, separators=(',', ':')).encode('utf-8')
    output = Path(args.output)
    with output.open('xb') as stream:
        os.chmod(output, 0o600)
        stream.write(encoded + b'\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    for option in ('output', 'cli', 'simulator', 'temporary-root'):
        parser.add_argument('--' + option, required=True)
    parser.add_argument('--exit-status', type=int, required=True)
    arguments = parser.parse_args()
    if arguments.exit_status != 0:
        collect(arguments)
