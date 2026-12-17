import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math';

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
      req.headers.set('User-Agent', 'LakkiMarketApp/1.0');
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
      req.headers.set('User-Agent', 'LakkiMarketApp/1.0');
      final resp = await req.close().timeout(const Duration(seconds: 8));
      if (resp.statusCode < 200 || resp.statusCode >= 300) return null;
      final raw = await resp.transform(utf8.decoder).join();
      final json = jsonDecode(raw) as Map<String, dynamic>;
      final addr = json['address'] as Map<String, dynamic>? ?? const {};
      final suburb = ((addr['neighbourhood'] as String?) ??
              (addr['quarter'] as String?) ??
              (addr['suburb'] as String?) ??
              (addr['city_district'] as String?) ??
              (addr['residential'] as String?) ??
              (addr['hamlet'] as String?) ??
              (addr['locality'] as String?) ??
              (addr['village'] as String?) ??
              (addr['road'] as String?) ??
              '')
          .trim();
      final town = ((addr['town'] as String?) ??
              (addr['municipality'] as String?) ??
              '')
          .trim();
      final district = _resolveDistrictFromAddress(
        addr,
        fallback: town.isNotEmpty ? town : suburb,
      );
      final cleanTown = town
          .replaceAll(
            RegExp(r'\b(Cantonment|Tehsil)\b', caseSensitive: false),
            '',
          )
          .replaceAll(RegExp(r'\s+'), ' ')
          .trim();
      final areaName = (suburb.isNotEmpty &&
              cleanTown.isNotEmpty &&
              cleanTown.toLowerCase() != district.toLowerCase() &&
              !suburb.toLowerCase().contains(cleanTown.toLowerCase()))
          ? '$suburb, $cleanTown'
          : (suburb.isNotEmpty
              ? suburb
              : (cleanTown.isNotEmpty ? cleanTown : district));
      final province = _normalizeProvince(
        (addr['state'] as String?) ?? 'Pakistan',
      );
      if (areaName.isEmpty && district.isEmpty) return null;
      return PakistanArea(
        name: areaName.isNotEmpty ? areaName : district,
        district: district.isNotEmpty ? district : areaName,
        province: province,
        latitude: latitude,
        longitude: longitude,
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
    final candidates = <String>[
      if (addr['state_district'] is String) addr['state_district'] as String,
      if (addr['county'] is String) addr['county'] as String,
      if (addr['city'] is String) addr['city'] as String,
      if (addr['town'] is String) addr['town'] as String,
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
        .replaceAll(RegExp(r'\b(District|Division|Tehsil|Metropolitan Corporation|Cantonment)\b', caseSensitive: false), '')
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
    final lower = raw.trim().toLowerCase();
    if (lower.contains('khyber') || lower.contains('kpk')) {
      return 'Khyber Pakhtunkhwa';
    }
    if (lower.contains('punjab')) return 'Punjab';
    if (lower.contains('sindh')) return 'Sindh';
    if (lower.contains('baloch')) return 'Balochistan';
    if (lower.contains('islamabad')) return 'Islamabad Capital Territory';
    if (lower.contains('gilgit')) return 'Gilgit-Baltistan';
    if (lower.contains('kashmir') || lower.contains('azad')) {
      return 'Azad Jammu & Kashmir';
    }
    return raw.trim().isNotEmpty ? raw.trim() : 'Pakistan';
  }
}
