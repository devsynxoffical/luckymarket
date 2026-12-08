import 'dart:math' as math;

/// Represents a local administrative area in Pakistan.
class PakistanArea {
  const PakistanArea({
    required this.name,
    required this.district,
    required this.province,
    required this.latitude,
    required this.longitude,
  });

  final String name;
  final String district;
  final String province;
  final double latitude;
  final double longitude;
}

/// Selected location filter for Lakki Market.
class SelectedLocation {
  const SelectedLocation({
    required this.province,
    required this.district,
    required this.area,
    this.isAllPakistan = false,
  });

  const SelectedLocation.allPakistan()
      : province = 'All Pakistan',
        district = 'All Districts',
        area = 'All Areas',
        isAllPakistan = true;

  final String province;
  final String district;
  final String area;
  final bool isAllPakistan;

  String get displayLabel {
    if (isAllPakistan) return 'All';
    if (area != 'All Areas' && area.isNotEmpty) return '$area, $district';
    if (district != 'All Districts' && district.isNotEmpty) return district;
    return province;
  }

  Map<String, dynamic> toJson() => {
        'province': province,
        'district': district,
        'area': area,
        'isAllPakistan': isAllPakistan,
      };

  factory SelectedLocation.fromJson(Map<String, dynamic> json) {
    final allPk = json['isAllPakistan'] as bool? ?? false;
    if (allPk) return const SelectedLocation.allPakistan();
    return SelectedLocation(
      province: json['province'] as String? ?? 'KPK',
      district: json['district'] as String? ?? 'Lakki Marwat',
      area: json['area'] as String? ?? 'All Areas',
      isAllPakistan: false,
    );
  }
}

/// Comprehensive offline administrative dataset covering Pakistan provinces,
/// major cities/districts, and main local areas.
abstract final class PakistanLocations {
  static const List<String> selectableProvinces = [
    'KPK',
    'Punjab',
    'Sindh',
    'Balochistan',
    'Islamabad',
    'Gilgit-Baltistan',
    'AJK',
  ];

  static const List<String> provinces = [
    'All Pakistan',
    ...selectableProvinces,
  ];

  static final Map<String, Map<String, List<PakistanArea>>> hierarchy = {
    'KPK': {
      'Lakki Marwat': _areas('KPK', 'Lakki Marwat', 32.6079, 70.9114, const [
        'Lakki City',
        'Serai Naurang',
        'Tajazai',
        'Tajori',
        'Darra Pezu',
        'Ghazni Khel',
        'Begu Khel',
        'Landiwah',
      ]),
      'Peshawar': _areas('KPK', 'Peshawar', 34.0080, 71.5785, const [
        'Hayatabad',
        'University Road',
        'Saddar',
        'Gulbahar',
        'Warsak Road',
        'Ring Road',
        'Dalazak Road',
        'Board Bazar',
      ]),
      'Bannu': _areas('KPK', 'Bannu', 32.9889, 70.6056, const [
        'Bannu City',
        'Domel',
        'Kakki',
        'Bazar Ahmad Khan',
        'Miryan',
      ]),
      'D.I. Khan': _areas('KPK', 'D.I. Khan', 31.8314, 70.9019, const [
        'D.I. Khan City',
        'Cantt',
        'Paroa',
        'Paharpur',
        'Tank Adda',
      ]),
      'Mardan': _areas('KPK', 'Mardan', 34.1986, 72.0404, const [
        'Mardan City',
        'Sheikh Maltoon Town',
        'Takht Bhai',
        'Par Hoti',
        'Baghdada',
      ]),
      'Abbottabad': _areas('KPK', 'Abbottabad', 34.1688, 73.2215, const [
        'Abbottabad City',
        'Mandian',
        'Jinnahabad',
        'Havelian',
        'Supply Bazar',
      ]),
      'Swat': _areas('KPK', 'Swat', 34.7717, 72.3602, const [
        'Mingora',
        'Saidu Sharif',
        'Kabal',
        'Matta',
        'Bahrain',
      ]),
      'Kohat': _areas('KPK', 'Kohat', 33.5889, 71.4429, const [
        'Kohat City',
        'KDA',
        'Lachi',
        'Junglekhel',
      ]),
      'Nowshera': _areas('KPK', 'Nowshera', 34.0153, 71.9747, const [
        'Nowshera Cantt',
        'Pabbi',
        'Akora Khattak',
        'Risalpur',
      ]),
      'Mansehra': _areas('KPK', 'Mansehra', 34.3313, 73.1980, const [
        'Mansehra City',
        'Shinkiari',
        'Balakot',
        'Oghi',
      ]),
      'Swabi': _areas('KPK', 'Swabi', 34.1202, 72.4698, const [
        'Swabi City',
        'Topi',
        'Zaida',
        'Lahor',
      ]),
      'Charsadda': _areas('KPK', 'Charsadda', 34.1482, 71.7406, const [
        'Charsadda City',
        'Tangi',
        'Shabqadar',
      ]),
      'Haripur': _areas('KPK', 'Haripur', 33.9946, 72.9341, const [
        'Haripur City',
        'Khalabat',
        'Khanpur',
      ]),
      'Karak': _areas('KPK', 'Karak', 33.1163, 71.0935, const [
        'Karak City',
        'Takht-e-Nasrati',
        'Banda Daud Shah',
      ]),
      'Tank': _areas('KPK', 'Tank', 32.2219, 70.3792, const [
        'Tank City',
        'Jandola',
      ]),
    },
    'Punjab': {
      'Lahore': _areas('Punjab', 'Lahore', 31.5204, 74.3587, const [
        'Gulberg III',
        'DHA Defence',
        'Johar Town',
        'Model Town',
        'Bahria Town',
        'Wapda Town',
        'Iqbal Town',
        'Cantt',
      ]),
      'Rawalpindi': _areas('Punjab', 'Rawalpindi', 33.5651, 73.0169, const [
        'Saddar',
        'Bahria Town',
        'Chaklala Scheme III',
        'Satellite Town',
        'Chakri Road',
        'Adiala Road',
      ]),
      'Faisalabad': _areas('Punjab', 'Faisalabad', 31.4504, 73.1350, const [
        'D Ground',
        'Peoples Colony',
        'Madina Town',
        'Samanabad',
        'Gulberg',
        'Jaranwala Road',
      ]),
      'Multan': _areas('Punjab', 'Multan', 30.1575, 71.5249, const [
        'Cantt',
        'Gulgasht Colony',
        'Model Town',
        'Shah Rukn-e-Alam',
        'Bosan Road',
      ]),
      'Gujranwala': _areas('Punjab', 'Gujranwala', 32.1877, 74.1945, const [
        'Satellite Town',
        'Model Town',
        'Peoples Colony',
        'DC Road',
        'Wapda Town',
      ]),
      'Sialkot': _areas('Punjab', 'Sialkot', 32.4945, 74.5229, const [
        'Cantt',
        'Model Town',
        'Paris Road',
        'Shahabpura',
        'Daska Road',
      ]),
      'Bahawalpur': _areas('Punjab', 'Bahawalpur', 29.3956, 71.6836, const [
        'Model Town A',
        'Model Town B',
        'Satellite Town',
        'Farid Gate',
      ]),
      'Sargodha': _areas('Punjab', 'Sargodha', 32.0740, 72.6861, const [
        'Satellite Town',
        'University Road',
        'Civil Lines',
        'Cantt',
      ]),
      'Gujrat': _areas('Punjab', 'Gujrat', 32.5731, 74.0750, const [
        'Model Town',
        'G.T. Road',
        'Jalalpur Jattan Road',
        'Shadman Colony',
      ]),
      'Sheikhupura': _areas('Punjab', 'Sheikhupura', 31.7167, 73.9850, const [
        'Civil Lines',
        'Housing Colony',
        'Lahore Road',
      ]),
      'Sahiwal': _areas('Punjab', 'Sahiwal', 30.6682, 73.1114, const [
        'Farid Town',
        'High Street',
        'Pakpattan Bazar',
      ]),
      'Rahim Yar Khan': _areas('Punjab', 'Rahim Yar Khan', 28.4212, 70.2989, const [
        'Model Town',
        'Abbasia Town',
        'Shahi Road',
      ]),
      'Jhelum': _areas('Punjab', 'Jhelum', 32.9425, 73.7257, const [
        'Civil Lines',
        'Cantt',
        'Machine Mohalla',
      ]),
      'D.G. Khan': _areas('Punjab', 'D.G. Khan', 30.0489, 70.6455, const [
        'Model Town',
        'Block Z',
        'Jampur Road',
      ]),
      'Kasur': _areas('Punjab', 'Kasur', 31.1179, 74.4408, const [
        'Model Town',
        'Railway Road',
        'Kot Radha Kishan',
      ]),
      'Okara': _areas('Punjab', 'Okara', 30.8081, 73.4458, const [
        'Cantt',
        'Model Town',
        'M.A. Jinnah Road',
      ]),
      'Chakwal': _areas('Punjab', 'Chakwal', 32.9328, 72.8630, const [
        'Talagang Road',
        'Bhoun Road',
        'Main Bazar',
      ]),
      'Attock': _areas('Punjab', 'Attock', 33.7667, 72.3600, const [
        'Attock City',
        'Kamra',
        'Fateh Jang',
        'Hasan Abdal',
      ]),
      'Mianwali': _areas('Punjab', 'Mianwali', 32.5839, 71.5370, const [
        'Mianwali City',
        'PAF Road',
        'Kamar Mushani',
      ]),
    },
    'Sindh': {
      'Karachi': _areas('Sindh', 'Karachi', 24.8607, 67.0011, const [
        'DHA Defence',
        'Clifton',
        'Gulshan-e-Iqbal',
        'Gulistan-e-Jauhar',
        'North Nazimabad',
        'Saddar',
        'PECHS',
        'Korangi',
        'Malir',
      ]),
      'Hyderabad': _areas('Sindh', 'Hyderabad', 25.3960, 68.3578, const [
        'Latifabad',
        'Qasimabad',
        'Saddar',
        'Autobahn Road',
        'Hirabad',
      ]),
      'Sukkur': _areas('Sindh', 'Sukkur', 27.7052, 68.8574, const [
        'Barrage Colony',
        'Military Road',
        'Minara Road',
        'New Pind',
      ]),
      'Larkana': _areas('Sindh', 'Larkana', 27.5590, 68.2120, const [
        'Civil Lines',
        'Jinnah Bagh',
        'Station Road',
      ]),
      'Mirpurkhas': _areas('Sindh', 'Mirpurkhas', 25.5276, 69.0159, const [
        'Satellite Town',
        'Umerkot Road',
        'Station Road',
      ]),
      'Nawabshah': _areas('Sindh', 'Nawabshah', 26.2442, 68.4100, const [
        'Sakrand Road',
        'VIP Road',
        'Society',
      ]),
      'Thatta': _areas('Sindh', 'Thatta', 24.7461, 67.9243, const [
        'Makli',
        'Main Bazar',
      ]),
      'Jacobabad': _areas('Sindh', 'Jacobabad', 28.2819, 68.4376, const [
        'Civil Lines',
        'Quetta Road',
      ]),
    },
    'Balochistan': {
      'Quetta': _areas('Balochistan', 'Quetta', 30.1798, 66.9750, const [
        'Jinnah Town',
        'Satellite Town',
        'Model Town',
        'Sariab Road',
        'Zarghoon Road',
        'Cantt',
      ]),
      'Gwadar': _areas('Balochistan', 'Gwadar', 25.1264, 62.3225, const [
        'Marine Drive',
        'New Town',
        'Sanghar Housing',
      ]),
      'Turbat': _areas('Balochistan', 'Turbat', 26.0031, 63.0544, const [
        'Main Bazar',
        'Satellite Town',
      ]),
      'Khuzdar': _areas('Balochistan', 'Khuzdar', 27.8119, 66.6114, const [
        'Civil Colony',
        'Quetta Road',
      ]),
      'Hub': _areas('Balochistan', 'Hub', 25.0258, 66.8906, const [
        'Hub Chowki',
        'RCD Highway',
      ]),
      'Sibi': _areas('Balochistan', 'Sibi', 29.5430, 67.8773, const [
        'Main Bazar',
        'Station Road',
      ]),
      'Chaman': _areas('Balochistan', 'Chaman', 30.9177, 66.4526, const [
        'Mall Road',
        'Boghra Road',
      ]),
    },
    'Islamabad': {
      'Islamabad': _areas('Islamabad', 'Islamabad', 33.6844, 73.0479, const [
        'F-6',
        'F-7',
        'F-8',
        'F-10',
        'F-11',
        'G-9',
        'G-10',
        'G-11',
        'I-8',
        'I-10',
        'Bahria Enclave',
        'DHA Islamabad',
        'Bani Gala',
      ]),
    },
    'Gilgit-Baltistan': {
      'Gilgit': _areas('Gilgit-Baltistan', 'Gilgit', 35.9208, 74.3080, const [
        'Jutial',
        'Danyore',
        'Kashrote',
        'NLI Market',
      ]),
      'Skardu': _areas('Gilgit-Baltistan', 'Skardu', 35.2971, 75.6333, const [
        'Main Bazar',
        'Hussainabad',
        'Satpara Road',
      ]),
      'Hunza': _areas('Gilgit-Baltistan', 'Hunza', 36.3167, 74.6500, const [
        'Karimabad',
        'Aliabad',
      ]),
      'Chilas': _areas('Gilgit-Baltistan', 'Chilas', 35.4206, 74.0967, const [
        'Main Bazar',
        'Zero Point',
      ]),
    },
    'AJK': {
      'Muzaffarabad': _areas('AJK', 'Muzaffarabad', 34.3700, 73.4711, const [
        'Chattar',
        'Chehla Bandi',
        'Upper Adda',
        'Domel',
      ]),
      'Mirpur': _areas('AJK', 'Mirpur', 33.1484, 73.7518, const [
        'Sector F-1',
        'Sector F-2',
        'Allama Iqbal Road',
        'New Mirpur City',
      ]),
      'Rawalakot': _areas('AJK', 'Rawalakot', 33.8578, 73.7604, const [
        'Main Bazar',
        'Chotta Gala',
        'Poonch University Road',
      ]),
      'Kotli': _areas('AJK', 'Kotli', 33.5184, 73.9022, const [
        'Main Bazar',
        'Gulhar Sharif',
      ]),
    },
  };

  static List<PakistanArea> _areas(
    String province,
    String district,
    double lat,
    double lon,
    List<String> names,
  ) {
    return List.generate(
      names.length,
      (i) => PakistanArea(
        name: names[i],
        district: district,
        province: province,
        latitude: lat + (i * 0.008),
        longitude: lon + (i * 0.008),
      ),
    );
  }

  static List<PakistanArea> get allAreas => hierarchy.values
      .expand((districts) => districts.values)
      .expand((areas) => areas)
      .toList();

  static List<String> get allDistricts =>
      hierarchy.values.expand((districts) => districts.keys).toList();

  static List<String> districtsFor(String province) {
    if (province == 'All Pakistan') {
      return allDistricts;
    }
    return hierarchy[province]?.keys.toList() ?? const [];
  }

  static List<String> areasFor(String province, String district) {
    if (district == 'All Districts') {
      if (province == 'All Pakistan') return const ['All Areas'];
      final map = hierarchy[province];
      if (map == null) return const ['All Areas'];
      return ['All Areas', ...map.values.expand((a) => a.map((e) => e.name))];
    }
    if (province != 'All Pakistan') {
      final areas = hierarchy[province]?[district];
      if (areas != null) {
        return ['All Areas', ...areas.map((e) => e.name)];
      }
    }
    for (final p in hierarchy.values) {
      if (p.containsKey(district)) {
        return ['All Areas', ...p[district]!.map((e) => e.name)];
      }
    }
    return const ['All Areas'];
  }

  /// Finds the nearest Pakistani local area for given GPS coordinates.
  static PakistanArea nearestArea(double latitude, double longitude) {
    final areas = allAreas;
    PakistanArea best = areas.first;
    double bestDist = double.infinity;
    for (final area in areas) {
      final d = _haversineKm(
        latitude,
        longitude,
        area.latitude,
        area.longitude,
      );
      if (d < bestDist) {
        bestDist = d;
        best = area;
      }
    }
    return best;
  }

  /// Priority score: 0 = current area, 1 = same district, 2 = same province, 3 = other Pakistan.
  static int priorityRank({
    required SelectedLocation userLocation,
    required String itemProvince,
    required String itemDistrict,
    required String itemArea,
  }) {
    if (userLocation.isAllPakistan) return 0;
    if (userLocation.area != 'All Areas' &&
        itemArea.toLowerCase() == userLocation.area.toLowerCase() &&
        itemDistrict.toLowerCase() == userLocation.district.toLowerCase()) {
      return 0;
    }
    if (userLocation.district != 'All Districts' &&
        itemDistrict.toLowerCase() == userLocation.district.toLowerCase()) {
      return 1;
    }
    if (userLocation.province != 'All Pakistan' &&
        itemProvince.toLowerCase() == userLocation.province.toLowerCase()) {
      return 2;
    }
    return 3;
  }

  static double _haversineKm(
    double lat1,
    double lon1,
    double lat2,
    double lon2,
  ) {
    const r = 6371.0;
    final dLat = _deg2rad(lat2 - lat1);
    final dLon = _deg2rad(lon2 - lon1);
    final a = math.sin(dLat / 2) * math.sin(dLat / 2) +
        math.cos(_deg2rad(lat1)) *
            math.cos(_deg2rad(lat2)) *
            math.sin(dLon / 2) *
            math.sin(dLon / 2);
    final c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a));
    return r * c;
  }

  static double _deg2rad(double deg) => deg * (math.pi / 180.0);
}
