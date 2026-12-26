import 'dart:async';
import 'dart:io' show Platform;

import 'package:flutter/foundation.dart' show kIsWeb;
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

  /// Stop listening once a fix is at least this accurate (metres).
  static const double _goodAccuracyMeters = 20;

  /// Maximum time spent waiting for the GPS to converge on a precise fix.
  static const Duration _maxWait = Duration(seconds: 15);

  LocationSettings _preciseSettings() {
    if (!kIsWeb && Platform.isAndroid) {
      return AndroidSettings(
        accuracy: LocationAccuracy.best,
        distanceFilter: 0,
        intervalDuration: const Duration(seconds: 1),
      );
    }
    if (!kIsWeb && (Platform.isIOS || Platform.isMacOS)) {
      return AppleSettings(
        accuracy: LocationAccuracy.bestForNavigation,
        distanceFilter: 0,
        pauseLocationUpdatesAutomatically: false,
      );
    }
    return const LocationSettings(
      accuracy: LocationAccuracy.best,
      distanceFilter: 0,
    );
  }

  /// Listens to live GPS updates for up to [_maxWait] and returns the most
  /// accurate fix seen, stopping early once it is within [_goodAccuracyMeters].
  /// The first reading a phone reports is often a coarse wifi/cell estimate,
  /// so taking it directly produces locations that are hundreds of metres off.
  @override
  Future<Position> getCurrentPosition() async {
    Position? best;
    final done = Completer<void>();
    StreamSubscription<Position>? sub;
    try {
      sub = Geolocator.getPositionStream(locationSettings: _preciseSettings())
          .listen(
        (pos) {
          if (best == null || pos.accuracy < best!.accuracy) best = pos;
          if (pos.accuracy > 0 &&
              pos.accuracy <= _goodAccuracyMeters &&
              !done.isCompleted) {
            done.complete();
          }
        },
        onError: (Object _) {
          if (!done.isCompleted) done.complete();
        },
        cancelOnError: true,
      );
      await done.future.timeout(_maxWait, onTimeout: () {});
    } catch (_) {
      // Fall through to the one-shot request below.
    } finally {
      await sub?.cancel();
    }

    if (best != null) return best!;

    // Stream produced nothing: one more single high-accuracy request.
    return Geolocator.getCurrentPosition(
      locationSettings: const LocationSettings(
        accuracy: LocationAccuracy.high,
        timeLimit: Duration(seconds: 10),
      ),
    );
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
      // Offline fallback only names the nearest known area; the pin itself
      // must always be the user's real GPS fix, never the area's centre.
      final nearest = geocoded == null
          ? PakistanLocations.nearestAreaWithin(
              pos.latitude,
              pos.longitude,
              maxKm: 15.0,
            )
          : null;
      final baseArea = geocoded ?? nearest;
      final resolved = baseArea == null
          ? null
          : PakistanArea(
              name: baseArea.name,
              district: baseArea.district,
              province: baseArea.province,
              latitude: pos.latitude,
              longitude: pos.longitude,
              fullAddress: baseArea.fullAddress ??
                  PakistanLocationSearchService.composeAddress([
                    PakistanLocationSearchService.shortPlusCode(
                      pos.latitude,
                      pos.longitude,
                    ),
                    baseArea.name,
                    baseArea.district,
                  ]),
              accuracyMeters: pos.accuracy > 0 ? pos.accuracy : null,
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
