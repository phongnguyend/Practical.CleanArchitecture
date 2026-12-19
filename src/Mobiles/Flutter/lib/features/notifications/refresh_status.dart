class RefreshStatus {
  const RefreshStatus({
    this.status = 'Waiting',
    this.startedAt,
    this.finishedAt,
  });

  final String status;
  final DateTime? startedAt;
  final DateTime? finishedAt;

  RefreshStatus.start()
    : this(status: 'Refreshing', startedAt: DateTime.now().toUtc());

  RefreshStatus finish({required bool success}) => RefreshStatus(
    status: success ? 'Refreshed' : 'Failed',
    startedAt: startedAt,
    finishedAt: DateTime.now().toUtc(),
  );
}
