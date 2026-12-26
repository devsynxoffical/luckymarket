import 'package:flutter_test/flutter_test.dart';
import 'package:geolocator/geolocator.dart';
import 'package:laki_market/services/location_service.dart';
import 'package:laki_market/services/pakistan_location_search_service.dart';

class _FixedGpsAdapter implements LocationPlatformAdapter {
  _FixedGpsAdapter(this.lat, this.lon, this.accuracy);

  final double lat;
  final double lon;
  final double accuracy;

  @override
  Future<bool> isLocationServiceEnabled() async => true;

  @override
  Future<LocationPermission> checkPermission() async =>
      LocationPermission.whileInUse;

  @override
  Future<LocationPermission> requestPermission() async =>
      LocationPermission.whileInUse;

  @override
  Future<bool> openLocationSettings() async => true;

  @override
  Future<bool> openAppSettings() async => true;

  @override
  Future<Position> getCurrentPosition() async => Position(
        longitude: lon,
        latitude: lat,
        timestamp: DateTime(2026),
        accuracy: accuracy,
        altitude: 0,
        altitudeAccuracy: 0,
        heading: 0,
        headingAccuracy: 0,
        speed: 0,
        speedAccuracy: 0,
      );
}

void main() {
  group('Plus codes', () {
    test('match the Open Location Code reference values', () {
      expect(PakistanLocationSearchService.plusCode(47.0000625, 8.0000625),
          '8FVC2222+22');
      expect(PakistanLocationSearchService.plusCode(37.422, -122.0841),
          '849VCWC8+R9');
      expect(PakistanLocationSearchService.plusCode(27.7873, 69.1218),
          '7JVFQ4PC+WP');
      expect(PakistanLocationSearchService.shortPlusCode(27.7873, 69.1218),
          'Q4PC+WP');
    });
  });

  group('composeAddress', () {
    test('skips blanks and duplicates and ends with Pakistan', () {
      expect(
        PakistanLocationSearchService.composeAddress(
          ['Q4PC+WP', '', 'Street 2', 'Pano Aqil', ' pano aqil ', 'Pakistan'],
        ),
        'Q4PC+WP, Street 2, Pano Aqil, Pakistan',
      );
    });
  });

  group('Auto location pin', () {
    test('keeps the real GPS coordinates, never the area centre', () async {
      // A point a few km off Peshawar centre; reverse geocoding is unreachable
      // in tests, so the offline area lookup only supplies the name.
      const lat = 34.0151;
      const lon = 71.5249;
      final service =
          LocationService(adapter: _FixedGpsAdapter(lat, lon, 8));
      final res = await service.detectCurrentPakistanArea();
      expect(res.isSuccess, isTrue);
      expect(res.area!.latitude, lat);
      expect(res.area!.longitude, lon);
      expect(res.area!.accuracyMeters, 8);
      expect(res.area!.fullAddress, isNotNull);
      expect(
        res.area!.fullAddress,
        startsWith(PakistanLocationSearchService.shortPlusCode(lat, lon)),
      );
      expect(res.area!.fullAddress, endsWith('Pakistan'));
    });
  });
}
