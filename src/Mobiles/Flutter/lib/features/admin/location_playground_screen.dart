import 'dart:io';

import 'package:geolocator/geolocator.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../shared/widgets/home_button.dart';
import '../../shared/widgets/screen_header.dart';
import 'location_map.dart';

class LocationPlaygroundScreen extends StatefulWidget {
  const LocationPlaygroundScreen({super.key});

  @override
  State<LocationPlaygroundScreen> createState() =>
      _LocationPlaygroundScreenState();
}

class _LocationPlaygroundScreenState extends State<LocationPlaygroundScreen> {
  bool _busy = false;
  String _status = '';
  String _point = '';

  Future<void> _locate() async {
    setState(() {
      _busy = true;
      _point = '';
      _status = 'Finding your location...';
    });
    try {
      if (!await Geolocator.isLocationServiceEnabled()) {
        _status = 'Enable location services and try again.';
        return;
      }
      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied && mounted) {
        permission = await Geolocator.requestPermission();
      }
      if (permission != LocationPermission.whileInUse &&
          permission != LocationPermission.always) {
        _status = 'Allow location access in Settings and try again.';
        return;
      }
      if (!mounted) {
        return;
      }
      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 20),
        ),
      );
      _point =
          '${position.latitude.toStringAsFixed(6)},${position.longitude.toStringAsFixed(6)}';
      _status = 'Accuracy: ${position.accuracy.round()} m';
    } catch (_) {
      _status =
          'Location unavailable. Check your device settings and try again.';
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  Future<void> _openMap() async {
    final uri = Platform.isIOS
        ? Uri.https('maps.apple.com', '/', {'q': _point})
        : Uri.https('www.google.com', '/maps/search/', {
            'api': '1',
            'query': _point,
          });
    try {
      if (await launchUrl(uri, mode: LaunchMode.externalApplication)) {
        return;
      }
    } catch (_) {
      // The device may have no maps app or browser.
    }
    if (mounted) {
      setState(() => _status = 'No map app or browser available.');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 12,
      children: [
        ScreenHeader('Location'),
        if (_point.isEmpty)
          const Text(
            'Show your current position on the map. Location is checked only when you request it.',
          ),
        if (!_busy && _point.isEmpty)
          HomeButton(label: 'Find my location', onPressed: _locate),
        if (_status.isNotEmpty) Text(_status),
        if (_point.isNotEmpty) ...[
          SelectableText(
            'Latitude     ${_point.split(",").first}\nLongitude  ${_point.split(",").last}',
            style: const TextStyle(fontWeight: FontWeight.w600),
          ),
          LocationMap(_point, onLocate: _locate, onOpen: _openMap),
          const Text(
            'Drag to pan or pinch to zoom. The marker stays at your location.',
          ),
        ],
      ],
    );
  }
}
