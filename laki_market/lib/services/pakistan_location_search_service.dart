import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:flutter/widgets.dart' show Locale;
import 'package:geocoding/geocoding.dart' as native_geo;

import '../data/pakistan_locations.dart';

class LocationSuggestion {
  const LocationSuggestion({
    required this.name,
    required this.parentLocation,
    required this.district,
    required this.province,
    required this.fullAddress,
    this.latitude,
    this.longitude,
    this.placeId,
    this.isGooglePlace = false,
  });

  final String name;
  final String parentLocation;
  final String district;
  final String province;
  final String fullAddress;
  final double? latitude;
  final double? longitude;
  final String? placeId;
  final bool isGooglePlace;
}

/// Dynamic nationwide Pakistan location search & reverse geocoding.
///
/// Uses Google Places API (New) when `LAKI_GOOGLE_PLACES_API_KEY` is provided
/// via `--dart-define`, and falls back to OpenStreetMap Nominatim (`pk`)
/// so nationwide search works out of the box without hardcoded limits.
class PakistanLocationSearchService {
  static const String googlePlacesApiKey = String.fromEnvironment(
    'LAKI_GOOGLE_PLACES_API_KEY',
  );

  static String newSessionToken() {
    final rng = Random.secure();
    final bytes = List<int>.generate(16, (_) => rng.nextInt(256));
    return bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
  }

  static Future<List<LocationSuggestion>> search(
    String query, {
    String? districtHint,
    String primaryType = '(regions)',
    String? sessionToken,
  }) async {
    final trimmed = query.trim();
    if (trimmed.length < 2) return const [];

    if (googlePlacesApiKey.isNotEmpty) {
      final googleResults = await _searchGooglePlacesNew(
        trimmed,
        districtHint: districtHint,
        primaryType: primaryType,
        sessionToken: sessionToken,
      );
      if (googleResults.isNotEmpty) return googleResults;
    }

    return _searchNominatim(trimmed, districtHint: districtHint);
  }

  static Future<LocationSuggestion?> fetchGooglePlaceDetails(
    LocationSuggestion suggestion, {
    String? sessionToken,
  }) async {
    if (googlePlacesApiKey.isEmpty ||
        suggestion.placeId == null ||
        suggestion.placeId!.isEmpty ||
        !suggestion.isGooglePlace) {
      return suggestion;
    }
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 6);
    try {
      final uri = Uri.https(
        'places.googleapis.com',
        '/v1/places/${suggestion.placeId}',
        {
          if (sessionToken != null && sessionToken.isNotEmpty)
            'sessionToken': sessionToken,
        },
      );
      final req = await client.getUrl(uri);
      req.headers.set('X-Goog-Api-Key', googlePlacesApiKey);
      req.headers.set(
        'X-Goog-FieldMask',
        'id,displayName,formattedAddress,location,addressComponents',
      );
      final resp = await req.close();
      if (resp.statusCode < 200 || resp.statusCode >= 300) return suggestion;
      final raw = await resp.transform(utf8.decoder).join();
      final json = jsonDecode(raw) as Map<String, dynamic>;
      final loc = json['location'] as Map<String, dynamic>?;
      final lat = (loc?['latitude'] as num?)?.toDouble() ?? suggestion.latitude;
      final lng =
          (loc?['longitude'] as num?)?.toDouble() ?? suggestion.longitude;
      final formatted =
          (json['formattedAddress'] as String?) ?? suggestion.fullAddress;

      String district = suggestion.district;
      String province = suggestion.province;
      final comps = json['addressComponents'] as List<dynamic>? ?? const [];
      for (final c in comps.whereType<Map<String, dynamic>>()) {
        final types = (c['types'] as List<dynamic>? ?? const []).cast<String>();
        final text = (c['longText'] as String?) ?? '';
        if (types.contains('administrative_area_level_2') && text.isNotEmpty) {
          district = text;
        } else if (types.contains('locality') &&
            district.isEmpty &&
            text.isNotEmpty) {
          district = text;
        } else if (types.contains('administrative_area_level_1') &&
            text.isNotEmpty) {
          province = _normalizeProvince(text);
        }
      }

      return LocationSuggestion(
        name: suggestion.name,
        parentLocation:
            district.isNotEmpty ? district : suggestion.parentLocation,
        district: district.isNotEmpty ? district : suggestion.name,
        province: province.isNotEmpty ? province : 'Pakistan',
        fullAddress: formatted,
        latitude: lat,
        longitude: lng,
        placeId: suggestion.placeId,
        isGooglePlace: true,
      );
    } catch (_) {
      return suggestion;
    } finally {
      client.close(force: true);
    }
  }

  static Future<List<LocationSuggestion>> _searchGooglePlacesNew(
    String query, {
    String? districtHint,
    required String primaryType,
    String? sessionToken,
  }) async {
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 6);
    try {
      final uri =
          Uri.https('places.googleapis.com', '/v1/places:autocomplete');
      final req = await client.postUrl(uri);
      req.headers.set('Content-Type', 'application/json');
      req.headers.set('X-Goog-Api-Key', googlePlacesApiKey);
      final input = (districtHint != null &&
              districtHint.isNotEmpty &&
              !query.toLowerCase().contains(districtHint.toLowerCase()))
          ? '$query, $districtHint'
          : query;
      req.write(jsonEncode({
        'input': input,
        'includedRegionCodes': ['pk'],
        'includedPrimaryTypes': [primaryType],
        if (sessionToken != null && sessionToken.isNotEmpty)
          'sessionToken': sessionToken,
      }));
      final resp = await req.close();
      if (resp.statusCode < 200 || resp.statusCode >= 300) return const [];
      final raw = await resp.transform(utf8.decoder).join();
      final decoded = jsonDecode(raw) as Map<String, dynamic>;
      final suggestions = decoded['suggestions'] as List<dynamic>? ?? const [];
      final out = <LocationSuggestion>[];
      for (final s in suggestions.whereType<Map<String, dynamic>>()) {
        final pred = s['placePrediction'] as Map<String, dynamic>?;
        if (pred == null) continue;
        final placeId = pred['placeId'] as String?;
        final sf = pred['structuredFormat'] as Map<String, dynamic>?;
        final mainText =
            ((sf?['mainText'] as Map<String, dynamic>?)?['text'] as String?) ??
                '';
        final secondaryText = ((sf?['secondaryText']
                as Map<String, dynamic>?)?['text'] as String?) ??
            '';
        final fullText =
            ((pred['text'] as Map<String, dynamic>?)?['text'] as String?) ??
                '$mainText, $secondaryText';
        if (mainText.isEmpty) continue;
        final parts = secondaryText
            .split(',')
            .map((e) => e.trim())
            .where((e) => e.isNotEmpty && e.toLowerCase() != 'pakistan')
            .toList();
        final district = parts.isNotEmpty ? parts.first : mainText;
        final province =
            parts.length > 1 ? _normalizeProvince(parts.last) : 'Pakistan';
        out.add(
          LocationSuggestion(
            name: mainText,
            parentLocation: secondaryText.isNotEmpty ? secondaryText : district,
            district: district,
            province: province,
            fullAddress: fullText,
            placeId: placeId,
            isGooglePlace: true,
          ),
        );
      }
      return out;
    } catch (_) {
      return const [];
    } finally {
      client.close(force: true);
    }
  }

  static Future<List<LocationSuggestion>> _searchNominatim(
    String query, {
    String? districtHint,
  }) async {
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 6);
    try {
      final q = (districtHint != null &&
              districtHint.isNotEmpty &&
              !query.toLowerCase().contains(districtHint.toLowerCase()))
          ? '$query, $districtHint'
          : query;
      final uri = Uri.https('nominatim.openstreetmap.org', '/search', {
        'q': q,
        'countrycodes': 'pk',
        'format': 'jsonv2',
        'addressdetails': '1',
        'limit': '12',
        'accept-language': 'en,ur',
      });
      final req = await client.getUrl(uri);
      req.headers.set(
        'User-Agent',
        'LakkiMarketApp/1.0 (https://lakkimarket.pk; support@lakkimarket.pk)',
      );
      final resp = await req.close();
      if (resp.statusCode < 200 || resp.statusCode >= 300) return const [];
      final raw = await resp.transform(utf8.decoder).join();
      final list = jsonDecode(raw) as List<dynamic>;
      final out = <LocationSuggestion>[];
      final seen = <String>{};
      for (final item in list.whereType<Map<String, dynamic>>()) {
        final addr = item['address'] as Map<String, dynamic>? ?? const {};
        final name = ((item['name'] as String?) ??
                (addr['suburb'] as String?) ??
                (addr['neighbourhood'] as String?) ??
                (addr['village'] as String?) ??
                (addr['town'] as String?) ??
                (addr['city'] as String?) ??
                '')
            .trim();
        if (name.isEmpty) continue;
        final city = _resolveDistrictFromAddress(addr, fallback: name);
        final province = _normalizeProvince(
          (addr['state'] as String?) ?? 'Pakistan',
        );
        final key = '${name.toLowerCase()}|${city.toLowerCase()}';
        if (!seen.add(key)) continue;
        final displayName = (item['display_name'] as String?) ?? '$name, $city';
        out.add(
          LocationSuggestion(
            name: name,
            parentLocation: city != name ? '$city, $province' : province,
            district: city,
            province: province,
            fullAddress: displayName,
            latitude: double.tryParse('${item['lat']}'),
            longitude: double.tryParse('${item['lon']}'),
            placeId: 'osm_${item['place_id']}',
          ),
        );
      }
      return out;
    } catch (_) {
      return const [];
    } finally {
      client.close(force: true);
    }
  }

  static Future<PakistanArea?> reverseGeocode(
    double latitude,
    double longitude,
  ) async {
    if (!PakistanLocations.isInsidePakistan(latitude, longitude)) {
      return null;
    }

    // 1. Phone's own free geocoder (Android Geocoder / Apple CLGeocoder).
    // Needs no API key or billing. On Android it returns Google's full
    // address line, e.g. "Q4QC+5FP, Street 2, Pano Aqil Cantonment, ...".
    final nativeArea = await _reverseGeocodeNative(latitude, longitude);
    if (nativeArea != null) return nativeArea;

    // 2. Google Geocoding API, only if a key is configured.
    if (googlePlacesApiKey.isNotEmpty) {
      final googleArea = await _reverseGeocodeGoogle(latitude, longitude);
      if (googleArea != null) return googleArea;
    }

    // 2. Primary free reverse geocoder: OpenStreetMap Nominatim.
    final osmArea = await _reverseGeocodeNominatim(latitude, longitude);
    if (osmArea != null) return osmArea;

    // 3. Fast secondary free fallback: BigDataCloud (no rate-limit block).
    return _reverseGeocodeBigDataCloud(latitude, longitude);
  }

  static const String _plusCodeAlphabet = '23456789CFGHJMPQRVWX';

  /// Full 10-digit Open Location Code ("plus code"), e.g. "7JVFQ4PC+WP".
  /// Same codes Google Maps shows; computed offline, no API needed.
  static String plusCode(double latitude, double longitude) {
    final lat = latitude.clamp(-90.0, 89.9999999).toDouble();
    var lng = longitude;
    while (lng < -180) {
      lng += 360;
    }
    while (lng >= 180) {
      lng -= 360;
    }
    var latVal = ((lat + 90) * 8000).floor();
    var lngVal = ((lng + 180) * 8000).floor();
    final buf = List<String>.filled(10, '');
    for (var i = 4; i >= 0; i--) {
      buf[i * 2] = _plusCodeAlphabet[latVal % 20];
      buf[i * 2 + 1] = _plusCodeAlphabet[lngVal % 20];
      latVal ~/= 20;
      lngVal ~/= 20;
    }
    final code = buf.join();
    return '${code.substring(0, 8)}+${code.substring(8)}';
  }

  /// Short plus code ("Q4PC+WP"), valid when shown next to the town name.
  static String shortPlusCode(double latitude, double longitude) =>
      plusCode(latitude, longitude).substring(4);

  /// Joins address parts with ", ", skipping blanks and repeated names,
  /// and always ending with "Pakistan".
  static String composeAddress(List<String?> parts) {
    final out = <String>[];
    final seen = <String>{};
    for (final raw in parts) {
      final p = (raw ?? '').trim();
      if (p.isEmpty) continue;
      final key = p.toLowerCase();
      if (key == 'pakistan') continue;
      if (seen.add(key)) out.add(p);
    }
    out.add('Pakistan');
    return out.join(', ');
  }

  static Future<PakistanArea?> _reverseGeocodeNative(
    double latitude,
    double longitude,
  ) async {
    try {
      final geo = native_geo.Geocoding(locale: const Locale('en', 'PK'));
      if (!await geo.isPresent().timeout(const Duration(seconds: 3))) {
        return null;
      }
      final marks = await geo
          .placemarkFromCoordinates(latitude, longitude)
          .timeout(const Duration(seconds: 8));
      if (marks.isEmpty) return null;
      final p = marks.first;
      String t(String? v) => (v ?? '').trim();

      final country = t(p.isoCountryCode).toUpperCase();
      if (country.isNotEmpty && country != 'PK') return null;

      final subLocality = t(p.subLocality);
      final locality = t(p.locality);
      final subAdmin = t(p.subAdministrativeArea);
      final admin = t(p.administrativeArea);
      final street = t(p.street);
      final thoroughfare = t(p.thoroughfare);
      final number = t(p.subThoroughfare);

      final district = _normalizeDistrict(
        subAdmin.isNotEmpty ? subAdmin : locality,
      );
      final areaName = subLocality.isNotEmpty
          ? subLocality
          : (locality.isNotEmpty ? locality : district);
      if (areaName.isEmpty && district.isEmpty) return null;

      // Android puts the whole formatted address line in `street`.
      // Apple only gives the street itself, so build the line ourselves.
      String fullAddress;
      if (street.split(',').length >= 3) {
        fullAddress = composeAddress([
          if (!street.contains('+')) shortPlusCode(latitude, longitude),
          ...street.split(','),
        ]);
      } else {
        final streetPart = street.isNotEmpty
            ? street
            : [number, thoroughfare].where((e) => e.isNotEmpty).join(' ');
        fullAddress = composeAddress([
          shortPlusCode(latitude, longitude),
          streetPart,
          subLocality,
          locality,
          district,
        ]);
      }

      return PakistanArea(
        name: areaName.isNotEmpty ? areaName : district,
        district: district.isNotEmpty ? district : areaName,
        province: _normalizeProvince(admin.isNotEmpty ? admin : 'Pakistan'),
        latitude: latitude,
        longitude: longitude,
        fullAddress: fullAddress,
      );
    } catch (_) {
      // No geocoder on this device (e.g. phones without Google services),
      // no network, or running in tests: fall back to web geocoders.
      return null;
    }
  }

  /// Name of the closest named street within ~150 m, from OpenStreetMap
  /// via the free Overpass API. Used when Nominatim returns no road.
  static Future<String> _nearestStreetName(
    double latitude,
    double longitude,
  ) async {
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 5);
    try {
      final query = '[out:json][timeout:8];'
          'way(around:150,$latitude,$longitude)["highway"]["name"];'
          'out tags center 20;';
      final uri = Uri.https('overpass-api.de', '/api/interpreter');
      final req = await client.postUrl(uri);
      req.headers.set('Content-Type', 'application/x-www-form-urlencoded');
      req.headers.set('User-Agent', 'LakkiMarketApp/1.0');
      req.write('data=${Uri.encodeQueryComponent(query)}');
      final resp = await req.close().timeout(const Duration(seconds: 9));
      if (resp.statusCode < 200 || resp.statusCode >= 300) return '';
      final raw = await resp.transform(utf8.decoder).join();
      final json = jsonDecode(raw) as Map<String, dynamic>;
      final elements = json['elements'] as List<dynamic>? ?? const [];
      String best = '';
      var bestDist = double.infinity;
      for (final e in elements.whereType<Map<String, dynamic>>()) {
        final tags = e['tags'] as Map<String, dynamic>? ?? const {};
        final name =
            ((tags['name:en'] as String?) ?? (tags['name'] as String?) ?? '')
                .trim();
        final c = e['center'] as Map<String, dynamic>?;
        if (name.isEmpty || c == null) continue;
        final dLat = ((c['lat'] as num).toDouble() - latitude);
        final dLon = ((c['lon'] as num).toDouble() - longitude) *
            cos(latitude * pi / 180);
        final d = dLat * dLat + dLon * dLon;
        if (d < bestDist) {
          bestDist = d;
          best = name;
        }
      }
      return best;
    } catch (_) {
      return '';
    } finally {
      client.close(force: true);
    }
  }

  static Future<PakistanArea?> _reverseGeocodeGoogle(
    double latitude,
    double longitude,
  ) async {
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 6);
    try {
      final uri = Uri.https('maps.googleapis.com', '/maps/api/geocode/json', {
        'latlng': '$latitude,$longitude',
        'key': googlePlacesApiKey,
        'language': 'en',
      });
      final req = await client.getUrl(uri);
      final resp = await req.close().timeout(const Duration(seconds: 8));
      if (resp.statusCode < 200 || resp.statusCode >= 300) return null;
      final raw = await resp.transform(utf8.decoder).join();
      final json = jsonDecode(raw) as Map<String, dynamic>;
      final results = json['results'] as List<dynamic>? ?? const [];
      if (results.isEmpty) return null;
      final typed = results.whereType<Map<String, dynamic>>().toList();
      if (typed.isEmpty) return null;
      final first = typed.firstWhere(
        (r) => !((r['types'] as List<dynamic>? ?? const [])
            .contains('plus_code')),
        orElse: () => typed.first,
      );
      final comps = first['address_components'] as List<dynamic>? ?? const [];
      final formatted = ((first['formatted_address'] as String?) ?? '').trim();
      final googlePlus = ((json['plus_code'] as Map<String, dynamic>?)?[
                  'global_code'] as String?) ??
          '';
      final shortCode = googlePlus.length > 4
          ? googlePlus.substring(4)
          : shortPlusCode(latitude, longitude);
      final fullAddress = composeAddress([
        if (!formatted.contains('+')) shortCode,
        ...formatted.split(','),
      ]);

      String neighborhood = '';
      String sublocality = '';
      String locality = '';
      String district = '';
      String province = '';

      for (final c in comps.whereType<Map<String, dynamic>>()) {
        final types = (c['types'] as List<dynamic>? ?? const []).cast<String>();
        final text = ((c['long_name'] as String?) ?? '').trim();
        if (text.isEmpty) continue;
        if (types.contains('neighborhood') && neighborhood.isEmpty) {
          neighborhood = text;
        } else if ((types.contains('sublocality_level_1') ||
                types.contains('sublocality')) &&
            sublocality.isEmpty) {
          sublocality = text;
        } else if (types.contains('locality') && locality.isEmpty) {
          locality = text;
        } else if (types.contains('administrative_area_level_2') &&
            district.isEmpty) {
          district = text;
        } else if (types.contains('administrative_area_level_1') &&
            province.isEmpty) {
          province = _normalizeProvince(text);
        }
      }

      final resolvedDistrict = _normalizeDistrict(
        district.isNotEmpty ? district : locality,
      );
      final resolvedArea = neighborhood.isNotEmpty
          ? neighborhood
          : (sublocality.isNotEmpty
              ? sublocality
              : (locality.isNotEmpty ? locality : resolvedDistrict));
      if (resolvedArea.isEmpty && resolvedDistrict.isEmpty) return null;
      return PakistanArea(
        name: resolvedArea.isNotEmpty ? resolvedArea : resolvedDistrict,
        district: resolvedDistrict.isNotEmpty ? resolvedDistrict : resolvedArea,
        province: province.isNotEmpty ? province : 'KPK',
        latitude: latitude,
        longitude: longitude,
        fullAddress: fullAddress,
      );
    } catch (_) {
      return null;
    } finally {
      client.close(force: true);
    }
  }

  static Future<PakistanArea?> _reverseGeocodeNominatim(
    double latitude,
    double longitude,
  ) async {
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 6);
    try {
      final uri = Uri.https('nominatim.openstreetmap.org', '/reverse', {
        'lat': latitude.toString(),
        'lon': longitude.toString(),
        'format': 'jsonv2',
        'addressdetails': '1',
        'zoom': '18',
        'accept-language': 'en',
      });
      final req = await client.getUrl(uri);
      req.headers.set(
        'User-Agent',
        'LakkiMarketApp/1.0 (https://lakkimarket.pk; support@lakkimarket.pk)',
      );
      final resp = await req.close().timeout(const Duration(seconds: 8));
      if (resp.statusCode < 200 || resp.statusCode >= 300) return null;
      final raw = await resp.transform(utf8.decoder).join();
      final json = jsonDecode(raw) as Map<String, dynamic>;
      final addr = json['address'] as Map<String, dynamic>? ?? const {};

      // Prefer true local area/neighborhood/village names; avoid Tehsil/Division strings and unnamed roads.
      String pickClean(List<String> keys) {
        for (final k in keys) {
          final v = ((addr[k] as String?) ?? '').trim();
          if (v.isEmpty) continue;
          if (v.toLowerCase().contains('unnamed')) continue;
          return v;
        }
        return '';
      }

      final localArea = pickClean(const [
        'neighbourhood',
        'suburb',
        'quarter',
        'village',
        'hamlet',
        'locality',
        'residential',
      ]);
      final town = pickClean(const ['town', 'city', 'municipality']);
      final district = _resolveDistrictFromAddress(
        addr,
        fallback: town.isNotEmpty ? town : localArea,
      );
      final cleanTown = town
          .replaceAll(
            RegExp(r'\b(Cantonment|Tehsil|District|Division)\b',
                caseSensitive: false),
            '',
          )
          .replaceAll(RegExp(r'\s+'), ' ')
          .trim();

      final areaName = localArea.isNotEmpty
          ? localArea
          : (cleanTown.isNotEmpty ? cleanTown : district);
      final province = _normalizeProvince(
        (addr['state'] as String?) ?? 'Pakistan',
      );
      if (areaName.isEmpty && district.isEmpty) return null;
      var road = pickClean(const ['road', 'pedestrian', 'footway', 'street']);
      if (road.isEmpty) {
        road = await _nearestStreetName(latitude, longitude);
      }
      final house = ((addr['house_number'] as String?) ?? '').trim();
      final building = pickClean(const ['building', 'amenity', 'shop']);
      final street = [house, road].where((e) => e.isNotEmpty).join(' ');
      final fullAddress = composeAddress([
        shortPlusCode(latitude, longitude),
        building,
        street,
        localArea,
        town,
        district,
      ]);
      return PakistanArea(
        name: areaName.isNotEmpty ? areaName : district,
        district: district.isNotEmpty ? district : areaName,
        province: province,
        latitude: latitude,
        longitude: longitude,
        fullAddress: fullAddress,
      );
    } catch (_) {
      return null;
    } finally {
      client.close(force: true);
    }
  }

  static Future<PakistanArea?> _reverseGeocodeBigDataCloud(
    double latitude,
    double longitude,
  ) async {
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 6);
    try {
      final uri = Uri.https(
        'api.bigdatacloud.net',
        '/data/reverse-geocode-client',
        {
          'latitude': latitude.toString(),
          'longitude': longitude.toString(),
          'localityLanguage': 'en',
        },
      );
      final req = await client.getUrl(uri);
      final resp = await req.close().timeout(const Duration(seconds: 8));
      if (resp.statusCode < 200 || resp.statusCode >= 300) return null;
      final raw = await resp.transform(utf8.decoder).join();
      final json = jsonDecode(raw) as Map<String, dynamic>;
      final locality = ((json['locality'] as String?) ?? '').trim();
      final city = ((json['city'] as String?) ?? '').trim();
      final province = _normalizeProvince(
        (json['principalSubdivision'] as String?) ?? 'Pakistan',
      );

      // Extract District from administrative hierarchy if available.
      String district = '';
      final info = json['localityInfo'] as Map<String, dynamic>?;
      final adminList = info?['administrative'] as List<dynamic>? ?? const [];
      for (final a in adminList.whereType<Map<String, dynamic>>()) {
        final name = ((a['name'] as String?) ?? '').trim();
        final desc = ((a['description'] as String?) ?? '').toLowerCase();
        if (name.isNotEmpty && desc.contains('district')) {
          district = _normalizeDistrict(name);
          break;
        }
      }
      if (district.isEmpty) {
        district = _normalizeDistrict(city.isNotEmpty ? city : locality);
      }
      final areaName = locality.isNotEmpty ? locality : district;
      if (areaName.isEmpty && district.isEmpty) return null;
      return PakistanArea(
        name: areaName,
        district: district.isNotEmpty ? district : areaName,
        province: province,
        latitude: latitude,
        longitude: longitude,
        fullAddress: composeAddress([
          shortPlusCode(latitude, longitude),
          locality,
          city,
          district,
        ]),
      );
    } catch (_) {
      return null;
    } finally {
      client.close(force: true);
    }
  }

  static String _resolveDistrictFromAddress(
    Map<String, dynamic> addr, {
    String fallback = '',
  }) {
    // CRITICAL FOR PAKISTAN OSM:
    // `county` = actual District (e.g. "Lakki Marwat District")
    // `state_district` = administrative Division (e.g. "Bannu Division") -> MUST be checked LAST!
    final candidates = <String>[
      if (addr['county'] is String) addr['county'] as String,
      if (addr['city'] is String) addr['city'] as String,
      if (addr['town'] is String) addr['town'] as String,
      if (addr['state_district'] is String) addr['state_district'] as String,
      if (fallback.isNotEmpty) fallback,
    ];
    for (final raw in candidates) {
      final cleaned = raw
          .replaceAll(
            RegExp(
              r'\b(District|Division|Tehsil|Metropolitan Corporation|Cantonment)\b',
              caseSensitive: false,
            ),
            '',
          )
          .replaceAll(RegExp(r'\s+'), ' ')
          .trim();
      if (cleaned.isEmpty) continue;
      final lower = cleaned.toLowerCase();
      for (final p in PakistanLocations.selectableProvinces) {
        for (final d in PakistanLocations.districtsFor(p)) {
          if (d.toLowerCase() == lower || lower.contains(d.toLowerCase())) {
            return d;
          }
        }
      }
    }
    for (final raw in candidates) {
      final norm = _normalizeDistrict(raw);
      if (norm.isNotEmpty) return norm;
    }
    return fallback;
  }

  static String _normalizeDistrict(String raw) {
    var cleaned = raw
        .replaceAll(
          RegExp(
            r'\b(District|Division|Tehsil|Metropolitan Corporation|Cantonment)\b',
            caseSensitive: false,
          ),
          '',
        )
        .replaceAll(RegExp(r'\s+'), ' ')
        .trim();
    if (cleaned.isEmpty) return raw.trim();
    final lower = cleaned.toLowerCase();
    for (final p in PakistanLocations.selectableProvinces) {
      for (final d in PakistanLocations.districtsFor(p)) {
        if (d.toLowerCase() == lower || lower.contains(d.toLowerCase())) {
          return d;
        }
      }
    }
    return cleaned;
  }

  static String _normalizeProvince(String raw) {
    return PakistanLocations.normalizeProvince(raw);
  }
}
