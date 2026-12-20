import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:material_ui/material_ui.dart';
import 'package:path_provider/path_provider.dart';

class LocationMap extends StatefulWidget {
  const LocationMap(
    this.point, {
    this.onLocate,
    this.onOpen,
    this.loadTile = _loadTile,
    super.key,
  });

  final String point;
  final VoidCallback? onLocate;
  final VoidCallback? onOpen;
  final Future<File> Function(String path) loadTile;

  static Future<File> _loadTile(String path) async {
    final cache = await getTemporaryDirectory();
    final file = File('${cache.path}/osm-${path.replaceAll('/', '-')}');
    if (await file.exists() &&
        DateTime.now().difference(await file.lastModified()).inDays < 7) {
      return file;
    }
    final response = await http
        .get(
          Uri.https('tile.openstreetmap.org', path),
          headers: {'User-Agent': 'ClassifiedAds-Flutter/1.0'},
        )
        .timeout(const Duration(seconds: 15));
    if (response.statusCode != 200) {
      throw const HttpException('Tile unavailable');
    }
    return file.writeAsBytes(response.bodyBytes);
  }

  @override
  State<LocationMap> createState() => _LocationMapState();
}

class _LocationMapState extends State<LocationMap> {
  final _providers = <String, Uri?>{'OpenStreetMap': null};
  String _provider = 'OpenStreetMap';
  late double _x;
  late double _y;
  final _overlay = OverlayPortalController();
  late double _deviceX;
  late double _deviceY;
  Offset _drag = Offset.zero;
  Offset _pivot = Offset.zero;
  double _scale = 1;
  int _zoom = 15;
  int _attempt = 0;
  String? _tileError;

  void _move([VoidCallback? update]) {
    setState(() {
      _tileError = null;
      _attempt++;
      update?.call();
    });
  }

  void _reportError(Object error) {
    if (_tileError != null) {
      return;
    }
    setState(() {
      _tileError =
          error is SocketException &&
              error.message.contains('Failed host lookup')
          ? 'Cannot resolve tile.openstreetmap.org. Check your network or DNS settings.'
          : 'Could not load the map. Check your connection and try again.';
    });
  }

  @override
  void initState() {
    super.initState();
    _recenter();
    _configure();
  }

  Future<void> _configure() async {
    final config = jsonDecode(
      await rootBundle.loadString('assets/map-providers.json'),
    );
    if (!mounted) {
      return;
    }
    setState(() {
      for (final name in ['Google', 'Azure']) {
        final uri = Uri.tryParse(config['${name.toLowerCase()}MapsUrl'] ?? '');
        if (uri != null && uri.scheme == 'https' && uri.host.isNotEmpty) {
          _providers['$name Maps'] = uri;
        }
      }
    });
  }

  void _recenter() {
    final point = widget.point.split(',').map(double.parse).toList();
    _zoom = 15;
    _deviceX = _x = (point[1] + 180) / 360;
    final phi = point[0].clamp(-85.051128, 85.051128) * math.pi / 180;
    _deviceY = _y =
        (1 - math.log(math.tan(phi) + 1 / math.cos(phi)) / math.pi) / 2;
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: !_overlay.isShowing,
      onPopInvokedWithResult: (popped, _) {
        if (!popped && _overlay.isShowing) {
          setState(_overlay.hide);
        }
      },
      child: OverlayPortal(
        controller: _overlay,
        overlayChildBuilder: (context) => Material(
          child: SafeArea(
            child: Padding(
              padding: const EdgeInsets.all(12),
              child: _panel(true),
            ),
          ),
        ),
        child: _overlay.isShowing ? const SizedBox(height: 415) : _panel(false),
      ),
    );
  }

  void _finishGesture() {
    final next = (_zoom + (math.log(_scale) / math.ln2).round()).clamp(3, 19);
    final world = 256.0 * (1 << _zoom);
    final ratio = (1 << _zoom) / (1 << next);
    _move(() {
      _x = (_x + (_pivot.dx * (1 - ratio) - _drag.dx * ratio) / world) % 1;
      _y = (_y + (_pivot.dy * (1 - ratio) - _drag.dy * ratio) / world).clamp(
        0.0,
        1.0,
      );
      _zoom = next;
      _drag = Offset.zero;
      _scale = 1;
    });
  }

  Widget _panel(bool full) {
    final count = 1 << _zoom;
    final lat =
        (math.atan(math.exp(math.pi * (1 - 2 * _y))) * 360 / math.pi - 90)
            .toStringAsFixed(6);
    final lon = (_x * 360 - 180).toStringAsFixed(6);
    final endpoint = _providers[_provider];
    final map = LayoutBuilder(
      builder: (context, constraints) {
        final width = constraints.maxWidth.round();
        final height = full ? constraints.maxHeight.round() : 320;
        final levels = math.max(
          0,
          (math.log(math.max(width, height) / 640) / math.ln2).ceil(),
        );
        final delta = _deviceX - _x;
        final dx = (delta - delta.round()) * 256 * count;
        final dy = (_deviceY - _y) * 256 * count;
        final left = (_x * count * 256 - width / 2).round();
        final top = (_y * count * 256 - height / 2).round();
        return Semantics(
          container: true,
          label: 'Location map',
          child: GestureDetector(
            onScaleStart: (event) {
              _pivot = event.localFocalPoint - Offset(width / 2, height / 2);
            },
            onScaleUpdate: (event) => setState(() {
              _drag += event.focalPointDelta;
              _scale = event.scale.clamp(0.25, 4.0);
            }),
            onScaleEnd: (_) => _finishGesture(),
            child: ClipRect(
              child: Transform.translate(
                offset: _drag,
                child: Transform.scale(
                  scale: _scale,
                  child: Container(
                    height: height.toDouble(),
                    color: const Color(0xffe5eaf0),
                    child: Stack(
                      alignment: Alignment.center,
                      fit: StackFit.expand,
                      children: [
                        if (endpoint == null)
                          for (
                            var i = (left / 256).floor();
                            i * 256 < left + width;
                            i++
                          )
                            for (
                              var j = math.max(0, (top / 256).floor());
                              j < count && j * 256 < top + height;
                              j++
                            )
                              Positioned(
                                left: (i * 256 - left).toDouble(),
                                top: (j * 256 - top).toDouble(),
                                width: 256,
                                height: 256,
                                child: _Tile(
                                  '$_zoom/${i % count}/$j.png',
                                  key: ValueKey('$_attempt/$_zoom/$i/$j'),
                                  onFailure: _reportError,
                                  loadTile: widget.loadTile,
                                ),
                              ),
                        if (endpoint != null)
                          Image.network(
                            endpoint
                                .replace(
                                  queryParameters: {
                                    ...endpoint.queryParameters,
                                    if (_provider == 'Google Maps') ...{
                                      'center': '$lat,$lon',
                                      'zoom': (_zoom - levels).toString(),
                                      'size':
                                          '${width >> levels}x${height >> levels}',
                                      'scale': '2',
                                    } else ...{
                                      'center': '$lon,$lat',
                                      'zoom': (_zoom - 1).toString(),
                                      'width': '$width',
                                      'height': '$height',
                                      'tilesetId': 'microsoft.base.road',
                                      'api-version': '2024-04-01',
                                    },
                                  },
                                )
                                .toString(),
                            key: ValueKey(_attempt),
                            fit: BoxFit.fill,
                            errorBuilder: (_, _, _) => Align(
                              alignment: Alignment.topCenter,
                              child: FilledButton(
                                onPressed: _move,
                                child: const Text('Retry map'),
                              ),
                            ),
                          ),
                        Positioned(
                          left: width / 2 + dx - 9.5,
                          top: height / 2 + dy - 9.5,
                          child: Container(
                            key: const ValueKey('device-marker'),
                            width: 19,
                            height: 19,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: const Color(0xff245be0),
                              border: Border.all(color: Colors.white, width: 3),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
    final colors = Theme.of(context).colorScheme;
    Widget floating(Widget child) => Material(
      color: colors.surface,
      elevation: 3,
      borderRadius: BorderRadius.circular(12),
      clipBehavior: Clip.antiAlias,
      child: child,
    );
    final stage = ClipRRect(
      borderRadius: BorderRadius.circular(12),
      child: Stack(
        children: [
          map,
          if (_providers.length > 1)
            Positioned(
              left: 10,
              top: 10,
              right: 72,
              child: Align(
                alignment: Alignment.centerLeft,
                child: floating(
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 10),
                    child: DropdownButtonHideUnderline(
                      child: DropdownButton<String>(
                        value: _provider,
                        items: [
                          for (final name in _providers.keys)
                            DropdownMenuItem(value: name, child: Text(name)),
                        ],
                        onChanged: (name) {
                          if (name != null) {
                            _move(() => _provider = name);
                          }
                        },
                      ),
                    ),
                  ),
                ),
              ),
            ),
          Positioned(
            right: 10,
            top: 10,
            child: floating(
              IconButton(
                tooltip: full ? 'Restore map' : 'Maximize map',
                icon: Icon(full ? Icons.fullscreen_exit : Icons.fullscreen),
                onPressed: () => setState(full ? _overlay.hide : _overlay.show),
              ),
            ),
          ),
          Positioned(
            right: 10,
            bottom: 10,
            child: Column(
              spacing: 6,
              children: [
                floating(
                  IconButton(
                    tooltip: 'Zoom in',
                    onPressed: _zoom >= 19 ? null : () => _move(() => _zoom++),
                    icon: const Icon(Icons.add),
                  ),
                ),
                floating(
                  IconButton(
                    tooltip: 'Zoom out',
                    onPressed: _zoom <= 3 ? null : () => _move(() => _zoom--),
                    icon: const Icon(Icons.remove),
                  ),
                ),
                floating(
                  IconButton(
                    tooltip: 'Recenter',
                    onPressed: () => _move(_recenter),
                    icon: const Icon(Icons.my_location),
                  ),
                ),
              ],
            ),
          ),
          Positioned(
            left: 10,
            bottom: 10,
            right: 68,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 6,
              children: [
                floating(
                  Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 5,
                    ),
                    child: Semantics(
                      container: true,
                      child: Text(
                        'Zoom $_zoom',
                        style: Theme.of(context).textTheme.labelMedium,
                      ),
                    ),
                  ),
                ),
                Row(
                  spacing: 6,
                  children: [
                    if (widget.onLocate != null)
                      floating(
                        IconButton(
                          tooltip: 'Find my location',
                          onPressed: () {
                            if (full) {
                              _overlay.hide();
                            }
                            widget.onLocate!();
                          },
                          icon: const Icon(Icons.location_on_outlined),
                        ),
                      ),
                    if (widget.onOpen != null)
                      Flexible(
                        child: FilledButton.icon(
                          style: FilledButton.styleFrom(
                            minimumSize: const Size(0, 48),
                            padding: const EdgeInsets.symmetric(horizontal: 10),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                          ),
                          icon: const Icon(Icons.open_in_new, size: 18),
                          label: const Text('Open in Maps'),
                          onPressed: widget.onOpen,
                        ),
                      ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
    return Column(
      spacing: 8,
      children: [
        if (full)
          Expanded(child: stage)
        else
          ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 480),
            child: stage,
          ),
        if (endpoint == null)
          const Text(
            '\u00a9 OpenStreetMap contributors - openstreetmap.org/copyright',
            style: TextStyle(fontSize: 11),
          ),
        if (endpoint == null && _tileError != null)
          Semantics(
            liveRegion: true,
            child: Column(
              children: [
                Text(_tileError!, textAlign: TextAlign.center),
                OutlinedButton.icon(
                  onPressed: _move,
                  icon: const Icon(Icons.refresh),
                  label: const Text('Retry map'),
                ),
              ],
            ),
          ),
        Semantics(container: true, child: Text('Center: $lat, $lon')),
      ],
    );
  }
}

class _Tile extends StatefulWidget {
  const _Tile(
    this.path, {
    required this.onFailure,
    required this.loadTile,
    super.key,
  });
  final ValueChanged<Object> onFailure;
  final Future<File> Function(String path) loadTile;
  final String path;

  @override
  State<_Tile> createState() => _TileState();
}

class _TileState extends State<_Tile> {
  late final _image = widget.loadTile(widget.path).catchError((Object error) {
    if (mounted) {
      widget.onFailure(error);
    }
    throw error;
  });

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<File>(
      future: _image,
      builder: (_, snapshot) {
        if (!snapshot.hasData) {
          return const SizedBox.shrink();
        }
        return Image.file(snapshot.requireData, fit: BoxFit.fill);
      },
    );
  }
}
