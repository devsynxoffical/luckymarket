import 'dart:async';

import 'package:geolocator/geolocator.dart';

import '../data/pakistan_locations.dart';
import 'pakistan_location_search_service.dart';

enum LocationFetchStatus {
  success,
  gpsDisabled,
  permissionDenied,
  permissionDeniedForever,
  unavailable,
}

class LocationFetchResult {
  const LocationFetchResult({
    required this.status,
    this.area,
    this.errorMessage,
  });

  final LocationFetchStatus status;
  final PakistanArea? area;
  final String? errorMessage;

  bool get isSuccess => status == LocationFetchStatus.success && area != null;
}

/// Abstract gateway so GPS can be tested cleanly without platform channels.
abstract class LocationPlatformAdapter {
  Future<bool> isLocationServiceEnabled();
  Future<LocationPermission> checkPermission();
  Future<LocationPermission> requestPermission();
  Future<Position> getCurrentPosition();
  Future<bool> openLocationSettings();
  Future<bool> openAppSettings();
}

class GeolocatorPlatformAdapter implements LocationPlatformAdapter {
  @override
  Future<bool> isLocationServiceEnabled() =>
      Geolocator.isLocationServiceEnabled();

  @override
  Future<LocationPermission> checkPermission() => Geolocator.checkPermission();

  @override
  Future<LocationPermission> requestPermission() =>
      Geolocator.requestPermission();

  @override
  Future<Position> getCurrentPosition() async {
    try {
      return await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 12),
        ),
      );
    } catch (_) {
      try {
        return await Geolocator.getCurrentPosition(
          locationSettings: const LocationSettings(
            accuracy: LocationAccuracy.medium,
            timeLimit: Duration(seconds: 10),
          ),
        );
      } catch (_) {
        // Only fall back to cached position if it is fresh (< 5 minutes old).
        final last = await Geolocator.getLastKnownPosition();
        if (last != null) {
          final age = DateTime.now().difference(last.timestamp);
          if (age.inMinutes.abs() <= 5) {
            return last;
          }
        }
        rethrow;
      }
    }
  }

  @override
  Future<bool> openLocationSettings() => Geolocator.openLocationSettings();

  @override
  Future<bool> openAppSettings() => Geolocator.openAppSettings();
}

/// Handles GPS permission requests, error handling, and offline Pakistan area matching.
class LocationService {
  LocationService({LocationPlatformAdapter? adapter})
      : _adapter = adapter ?? GeolocatorPlatformAdapter();

  final LocationPlatformAdapter _adapter;

  Future<bool> openLocationSettings() => _adapter.openLocationSettings();

  Future<bool> openAppSettings() => _adapter.openAppSettings();

  Future<bool> hasGrantedPermission() async {
    try {
      final enabled = await _adapter.isLocationServiceEnabled();
      if (!enabled) return false;
      final perm = await _adapter.checkPermission();
      return perm == LocationPermission.whileInUse ||
          perm == LocationPermission.always;
    } catch (_) {
      return false;
    }
  }

  Future<LocationFetchResult> detectCurrentPakistanArea() async {
    try {
      final serviceEnabled = await _adapter.isLocationServiceEnabled();
      if (!serviceEnabled) {
        return const LocationFetchResult(
          status: LocationFetchStatus.gpsDisabled,
          errorMessage: 'GPS is disabled. Please enable location services.',
        );
      }

      var permission = await _adapter.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await _adapter.requestPermission();
      }

      if (permission == LocationPermission.denied) {
        return const LocationFetchResult(
          status: LocationFetchStatus.permissionDenied,
          errorMessage: 'Location permission denied. Select manually.',
        );
      }

      if (permission == LocationPermission.deniedForever) {
        return const LocationFetchResult(
          status: LocationFetchStatus.permissionDeniedForever,
          errorMessage:
              'Location permission permanently denied. Enable in app settings or select manually.',
        );
      }

      final pos = await _adapter.getCurrentPosition();
      if (!PakistanLocations.isInsidePakistan(pos.latitude, pos.longitude)) {
        return const LocationFetchResult(
          status: LocationFetchStatus.unavailable,
          errorMessage:
              'GPS coordinates are outside Pakistan. Please select your district and area manually.',
        );
      }
      final geocoded = await PakistanLocationSearchService.reverseGeocode(
        pos.latitude,
        pos.longitude,
      );
      final resolved = geocoded ??
          PakistanLocations.nearestAreaWithin(
            pos.latitude,
            pos.longitude,
            maxKm: 35.0,
          );
      if (resolved == null) {
        return const LocationFetchResult(
          status: LocationFetchStatus.unavailable,
          errorMessage:
              'Could not accurately determine your local area. Please select manually.',
        );
      }
      return LocationFetchResult(
        status: LocationFetchStatus.success,
        area: resolved,
      );
    } on TimeoutException {
      return const LocationFetchResult(
        status: LocationFetchStatus.unavailable,
        errorMessage: 'Location request timed out. Please select manually.',
      );
    } catch (e) {
      return LocationFetchResult(
        status: LocationFetchStatus.unavailable,
        errorMessage: 'Location unavailable: $e',
      );
    }
  }
}
