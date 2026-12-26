import 'dart:math' as math;

/// Represents a local administrative area in Pakistan.
class PakistanArea {
  const PakistanArea({
    required this.name,
    required this.district,
    required this.province,
    required this.latitude,
    required this.longitude,
    this.fullAddress,
    this.accuracyMeters,
  });

  final String name;
  final String district;
  final String province;
  final double latitude;
  final double longitude;

  /// Street-level address (e.g. "Q4QC+5FP, Street 2, Pano Aqil Cantonment,
  /// Pano Aqil, Pakistan"). Only set when resolved from a real GPS fix.
  final String? fullAddress;

  /// Reported GPS accuracy radius in metres, when known.
  final double? accuracyMeters;

  PakistanArea copyWith({
    String? name,
    String? district,
    String? province,
    double? latitude,
    double? longitude,
    String? fullAddress,
    double? accuracyMeters,
  }) {
    return PakistanArea(
      name: name ?? this.name,
      district: district ?? this.district,
      province: province ?? this.province,
      latitude: latitude ?? this.latitude,
      longitude: longitude ?? this.longitude,
      fullAddress: fullAddress ?? this.fullAddress,
      accuracyMeters: accuracyMeters ?? this.accuracyMeters,
    );
  }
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
      province: PakistanLocations.normalizeProvince(
        json['province'] as String? ?? 'KPK',
      ),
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
        'Serai Naurang (Tehsil)',
        'Serai Naurang',
        'Ghazni Khel (Tehsil)',
        'Ghazni Khel',
        'Bettani (Sub-Division)',
        'Tajazai',
        'Tajori',
        'Darra Pezu',
        'Begu Khel',
        'Landiwah',
        'Abba Khel',
        'Naurang Bazar',
        'Main Bazar Lakki',
        'Laki Railway Station',
        'Kurrum Bridge',
        'Pezu Pass',
        'Indus Highway',
        'Dallo Khel',
        'Shahbaz Khel',
      ]),
      'Peshawar': _areas('KPK', 'Peshawar', 34.0080, 71.5785, const [
        'Peshawar City',
        'Hayatabad',
        'University Road',
        'Saddar',
        'Gulbahar',
        'Warsak Road',
        'Ring Road',
        'Dalazak Road',
        'Board Bazar',
        'Cantt',
        'Tehkal',
        'Chamkani',
        'Badaber',
        'Mattani',
        'Mathra',
        'Shah Alam',
        'Qissa Khwani Bazar',
        'Karkhano Market',
        'Charsadda Road',
        'Kohat Road',
        'GT Road',
        'DHA Peshawar',
        'Regi Model Town',
        'Bahria Town Peshawar',
      ]),
      'Bannu': _areas('KPK', 'Bannu', 32.9889, 70.6056, const [
        'Bannu City',
        'Domel (Tehsil)',
        'Domel',
        'Kakki (Tehsil)',
        'Kakki',
        'Miryan (Tehsil)',
        'Miryan',
        'Baka Khel (Tehsil)',
        'Wazir (Sub-Division)',
        'Bazar Ahmad Khan',
        'Bannu Cantt',
        'Township Bannu',
        'Mandan',
        'Ghoriwala',
        'Kohat Road Bannu',
        'D.I. Khan Road',
        'Lakki Gate',
        'Chowk Qassaban',
      ]),
      'D.I. Khan': _areas('KPK', 'D.I. Khan', 31.8314, 70.9019, const [
        'D.I. Khan City',
        'Cantt',
        'Paroa (Tehsil)',
        'Paroa',
        'Paharpur (Tehsil)',
        'Paharpur',
        'Kulachi (Tehsil)',
        'Daraban (Tehsil)',
        'Darazinda (Tehsil)',
        'Tank Adda',
        'Circular Road',
        'Topanwala Bazar',
        'Gomal University Road',
        'Indus View',
        'Chashma Road',
        'Muryali',
        'Rattha Kulachi',
      ]),
      'Mardan': _areas('KPK', 'Mardan', 34.1986, 72.0404, const [
        'Mardan City',
        'Sheikh Maltoon Town',
        'Takht Bhai (Tehsil)',
        'Takht Bhai',
        'Katlang (Tehsil)',
        'Rustam (Tehsil)',
        'Garhi Kapura (Tehsil)',
        'Par Hoti',
        'Baghdada',
        'Cantt Mardan',
        'Nowshera Road',
        'Charsadda Road',
        'Shamsi Road',
        'Bank Road',
        'Toru',
      ]),
      'Abbottabad': _areas('KPK', 'Abbottabad', 34.1688, 73.2215, const [
        'Abbottabad City',
        'Mandian',
        'Jinnahabad',
        'Havelian (Tehsil)',
        'Havelian',
        'Lora (Tehsil)',
        'Lower Tanawal (Tehsil)',
        'Supply Bazar',
        'Kakul',
        'Nawan Shehr',
        'Mirpur Abbottabad',
        'Bilal Town',
        'PMA Kakul Road',
        'Karakoram Highway',
        'Nathia Gali',
        'Ayubia',
        'Thandiani',
      ]),
      'Swat': _areas('KPK', 'Swat', 34.7717, 72.3602, const [
        'Mingora',
        'Saidu Sharif',
        'Kabal (Tehsil)',
        'Kabal',
        'Matta (Tehsil)',
        'Matta',
        'Bahrain (Tehsil)',
        'Bahrain',
        'Babuzai (Tehsil)',
        'Barikot (Tehsil)',
        'Charbagh (Tehsil)',
        'Khwazakhela (Tehsil)',
        'Kalam',
        'Malam Jabba',
        'Fizagat',
        'Kanju Township',
      ]),
      'Kohat': _areas('KPK', 'Kohat', 33.5889, 71.4429, const [
        'Kohat City',
        'KDA',
        'Lachi (Tehsil)',
        'Lachi',
        'Gumbat (Tehsil)',
        'Dara Adam Khel (Tehsil)',
        'Junglekhel',
        'Kohat Cantt',
        'Pindi Road',
        'Bannu Road',
        'University Road Kohat',
        'Togh Bala',
      ]),
      'Nowshera': _areas('KPK', 'Nowshera', 34.0153, 71.9747, const [
        'Nowshera Cantt',
        'Nowshera Kalan',
        'Pabbi (Tehsil)',
        'Pabbi',
        'Jehangira (Tehsil)',
        'Akora Khattak',
        'Risalpur',
        'Azakhel',
        'Cherath',
        'GT Road Nowshera',
      ]),
      'Mansehra': _areas('KPK', 'Mansehra', 34.3313, 73.1980, const [
        'Mansehra City',
        'Shinkiari',
        'Balakot (Tehsil)',
        'Balakot',
        'Oghi (Tehsil)',
        'Oghi',
        'Baffa Pakhal (Tehsil)',
        'Darband (Tehsil)',
        'Ghazi Kot Township',
        'Naran',
        'Kaghan',
        'Dadar',
      ]),
      'Swabi': _areas('KPK', 'Swabi', 34.1202, 72.4698, const [
        'Swabi City',
        'Topi (Tehsil)',
        'Topi',
        'Lahor (Tehsil)',
        'Lahor',
        'Razar (Tehsil)',
        'Zaida',
        'Shah Mansoor',
        'GIKI Topi',
        'Tarbela Road',
        'Kalu Khan',
      ]),
      'Charsadda': _areas('KPK', 'Charsadda', 34.1482, 71.7406, const [
        'Charsadda City',
        'Tangi (Tehsil)',
        'Tangi',
        'Shabqadar (Tehsil)',
        'Shabqadar',
        'Prang',
        'Utmanzai',
        'Rajjar',
        'Sardheri',
      ]),
      'Haripur': _areas('KPK', 'Haripur', 33.9946, 72.9341, const [
        'Haripur City',
        'Khalabat Township',
        'Khalabat',
        'Khanpur (Tehsil)',
        'Khanpur',
        'Ghazi (Tehsil)',
        'Hattar Industrial Estate',
        'Sarai Saleh',
        'Tarbela',
      ]),
      'Karak': _areas('KPK', 'Karak', 33.1163, 71.0935, const [
        'Karak City',
        'Takht-e-Nasrati (Tehsil)',
        'Takht-e-Nasrati',
        'Banda Daud Shah (Tehsil)',
        'Banda Daud Shah',
        'Sabirabad',
        'Chokara',
        'Teri',
      ]),
      'Tank': _areas('KPK', 'Tank', 32.2219, 70.3792, const [
        'Tank City',
        'Jandola (Sub-Division)',
        'Jandola',
        'Gomal',
        'Mullazai',
        'Kaur',
        'Main Bazar Tank',
      ]),
    },
    'Punjab': {
      'Lahore': _areas('Punjab', 'Lahore', 31.5204, 74.3587, const [
        'Lahore City',
        'Gulberg III',
        'DHA Defence',
        'Johar Town',
        'Model Town',
        'Bahria Town',
        'Wapda Town',
        'Iqbal Town',
        'Cantt',
        'Model Town (Tehsil)',
        'Raiwind (Tehsil)',
        'Shalimar (Tehsil)',
        'Lahore Cantt (Tehsil)',
        'Township',
        'Faisal Town',
        'Garden Town',
        'Cavalry Ground',
        'Samanabad',
        'Shadman',
        'Anarkali',
        'Mall Road',
        'Ferozepur Road',
        'Canal Road',
        'Valencia Town',
        'Lake City',
        'Al-Kabir Town',
        'Park View City',
        'Thokar Niaz Baig',
        'Shahdara',
        'Mughalpura',
      ]),
      'Rawalpindi': _areas('Punjab', 'Rawalpindi', 33.5651, 73.0169, const [
        'Rawalpindi City',
        'Saddar',
        'Bahria Town',
        'Chaklala Scheme III',
        'Satellite Town',
        'Chakri Road',
        'Adiala Road',
        'Gujar Khan (Tehsil)',
        'Kahuta (Tehsil)',
        'Kallar Syedan (Tehsil)',
        'Kotli Sattian (Tehsil)',
        'Murree (Tehsil)',
        'Taxila (Tehsil)',
        'Wah Cantt',
        'Peshawar Road',
        'Murree Road',
        'Chandni Chowk',
        'Commercial Market',
        'Shamsabad',
        'Faizabad',
        'Westridge',
        'Tench Bhatta',
        'Lalazar',
        'Askari',
        'Gulraiz Housing Scheme',
        'Raja Bazar',
      ]),
      'Faisalabad': _areas('Punjab', 'Faisalabad', 31.4504, 73.1350, const [
        'Faisalabad City',
        'D Ground',
        'Peoples Colony',
        'Madina Town',
        'Samanabad',
        'Gulberg',
        'Jaranwala Road',
        'Jaranwala (Tehsil)',
        'Samundri (Tehsil)',
        'Tandlianwala (Tehsil)',
        'Chak Jhumra (Tehsil)',
        'Canal Road',
        'Sargodha Road',
        'Jhang Road',
        'Satiana Road',
        'Kohinoor City',
        'Eden Valley',
        'Ghulam Muhammad Abad',
        'Clock Tower (Ghanta Ghar)',
        'Susan Road',
        'Wapda City',
        'Millat Town',
      ]),
      'Multan': _areas('Punjab', 'Multan', 30.1575, 71.5249, const [
        'Multan City',
        'Cantt',
        'Gulgasht Colony',
        'Model Town',
        'Shah Rukn-e-Alam',
        'Bosan Road',
        'Shujabad (Tehsil)',
        'Jalalpur Pirwala (Tehsil)',
        'DHA Multan',
        'Wapda Town Multan',
        'New Multan',
        'Mumtazabad',
        'Vehari Road',
        'Khanewal Road',
        'Hussain Agahi',
        'Nawan Shehr',
        'Buch Villas',
        'Royal Orchard',
      ]),
      'Gujranwala': _areas('Punjab', 'Gujranwala', 32.1877, 74.1945, const [
        'Gujranwala City',
        'Satellite Town',
        'Model Town',
        'Peoples Colony',
        'DC Road',
        'Wapda Town',
        'Kamoke (Tehsil)',
        'Nowshera Virkan (Tehsil)',
        'Wazirabad (Tehsil)',
        'Cantt Gujranwala',
        'GT Road',
        'Sialkot Bypass',
        'Citi Housing',
        'Master City',
        'Rahwali Cantt',
        'Sialkot Road',
      ]),
      'Sialkot': _areas('Punjab', 'Sialkot', 32.4945, 74.5229, const [
        'Sialkot City',
        'Cantt',
        'Model Town',
        'Paris Road',
        'Shahabpura',
        'Daska Road',
        'Daska (Tehsil)',
        'Pasrur (Tehsil)',
        'Sambrial (Tehsil)',
        'Citi Housing Sialkot',
        'Kashmir Road',
        'Allama Iqbal Chowk',
        'Rangpura',
        'Khadim Ali Road',
        'Ugoki',
      ]),
      'Bahawalpur': _areas('Punjab', 'Bahawalpur', 29.3956, 71.6836, const [
        'Bahawalpur City',
        'Model Town A',
        'Model Town B',
        'Satellite Town',
        'Farid Gate',
        'Ahmadpur East (Tehsil)',
        'Hasilpur (Tehsil)',
        'Khairpur Tamewali (Tehsil)',
        'Yazman (Tehsil)',
        'DHA Bahawalpur',
        'Cantt Bahawalpur',
        'University Chowk',
        'Circular Road',
        'Shadab Colony',
        'Baghdad-ul-Jadid',
      ]),
      'Sargodha': _areas('Punjab', 'Sargodha', 32.0740, 72.6861, const [
        'Sargodha City',
        'Satellite Town',
        'University Road',
        'Civil Lines',
        'Sargodha Cantt',
        'Bhalwal (Tehsil)',
        'Bhera (Tehsil)',
        'Kot Momin (Tehsil)',
        'Sahiwal Sargodha (Tehsil)',
        'Shahpur (Tehsil)',
        'Sillanwali (Tehsil)',
        'Gulberg City',
        'Model Town',
        'Shadman Colony',
        'Jinnah Colony',
        'Iqbal Colony',
        'Officer Colony',
        'Fazal Town',
        'Islampura',
        'Muhammadi Colony',
        'Fatima Jinnah Road',
        'Stadium Road',
        'Kutchery Bazar',
        'Urdu Bazar',
        'Karkhana Bazar',
        'Company Bagh',
        'General Bus Stand',
        'Sargodha Medical College',
        'PAF Base Mushaf',
        'Lahore Road',
        'Faisalabad Road',
        'Khushab Road',
        'Mianwali Road',
        'Lalian Road',
        'Bhagtanwala',
        'Phularwan',
        'Jhawarian',
        'Farooka',
        'Miani',
        'Chak 46 NB',
        'Chak 47 NB',
      ]),
      'Gujrat': _areas('Punjab', 'Gujrat', 32.5731, 74.0750, const [
        'Gujrat City',
        'Model Town',
        'G.T. Road',
        'Jalalpur Jattan Road',
        'Shadman Colony',
        'Kharian (Tehsil)',
        'Sarai Alamgir (Tehsil)',
        'Jalalpur Jattan',
        'Lalamusa',
        'Bhimber Road',
        'Sargodha Road Gujrat',
        'Fawara Chowk',
      ]),
      'Sheikhupura': _areas('Punjab', 'Sheikhupura', 31.7167, 73.9850, const [
        'Sheikhupura City',
        'Civil Lines',
        'Housing Colony',
        'Lahore Road',
        'Ferozewala (Tehsil)',
        'Muridke (Tehsil)',
        'Safdarabad (Tehsil)',
        'Sharaqpur (Tehsil)',
        'Sargodha Road',
        'Hiran Minar Road',
        'Stadium Road',
      ]),
      'Sahiwal': _areas('Punjab', 'Sahiwal', 30.6682, 73.1114, const [
        'Sahiwal City',
        'Farid Town',
        'High Street',
        'Pakpattan Bazar',
        'Chichawatni (Tehsil)',
        'Chichawatni',
        'Harappa',
        'Civil Lines Sahiwal',
        'Palm City',
        'GT Road Sahiwal',
        'Jinnah Town',
      ]),
      'Rahim Yar Khan': _areas('Punjab', 'Rahim Yar Khan', 28.4212, 70.2989, const [
        'Rahim Yar Khan City',
        'Model Town',
        'Abbasia Town',
        'Shahi Road',
        'Khanpur (Tehsil)',
        'Liaquatpur (Tehsil)',
        'Sadiqabad (Tehsil)',
        'Sadiqabad',
        'Gulshan-e-Iqbal',
        'Factory Area',
        'Airport Road',
        'Jinnah Park',
      ]),
      'Jhelum': _areas('Punjab', 'Jhelum', 32.9425, 73.7257, const [
        'Jhelum City',
        'Civil Lines',
        'Cantt',
        'Machine Mohalla',
        'Dina (Tehsil)',
        'Dina',
        'Pind Dadan Khan (Tehsil)',
        'Sohawa (Tehsil)',
        'Citi Housing Jhelum',
        'GT Road Jhelum',
        'Kala Gujran',
        'Rohtas Road',
      ]),
      'D.G. Khan': _areas('Punjab', 'D.G. Khan', 30.0489, 70.6455, const [
        'D.G. Khan City',
        'Model Town',
        'Block Z',
        'Jampur Road',
        'Taunsa Sharif (Tehsil)',
        'Kot Chutta (Tehsil)',
        'De-Excluded Area',
        'Sakhi Sarwar',
        'Multan Road',
        'Quaid-e-Azam Road',
        'Gadai',
      ]),
      'Kasur': _areas('Punjab', 'Kasur', 31.1179, 74.4408, const [
        'Kasur City',
        'Model Town',
        'Railway Road',
        'Kot Radha Kishan (Tehsil)',
        'Kot Radha Kishan',
        'Chunian (Tehsil)',
        'Pattoki (Tehsil)',
        'Pattoki',
        'Shahbaz Khan Road',
        'Ganda Singh Wala',
        'Kanganpur',
      ]),
      'Okara': _areas('Punjab', 'Okara', 30.8081, 73.4458, const [
        'Okara City',
        'Cantt',
        'Model Town',
        'M.A. Jinnah Road',
        'Depalpur (Tehsil)',
        'Depalpur',
        'Renala Khurd (Tehsil)',
        'Renala Khurd',
        'Haveli Lakha',
        'Basirpur',
        'GT Road Okara',
        'Benazir Road',
      ]),
      'Chakwal': _areas('Punjab', 'Chakwal', 32.9328, 72.8630, const [
        'Chakwal City',
        'Talagang Road',
        'Bhoun Road',
        'Main Bazar',
        'Choa Saidan Shah (Tehsil)',
        'Kallar Kahar (Tehsil)',
        'Lawa (Tehsil)',
        'Talagang (Tehsil)',
        'Balkassar',
        'Neela Dullah',
        'Jhelum Road',
      ]),
      'Attock': _areas('Punjab', 'Attock', 33.7667, 72.3600, const [
        'Attock City',
        'Kamra',
        'Fateh Jang (Tehsil)',
        'Fateh Jang',
        'Hasan Abdal (Tehsil)',
        'Hasan Abdal',
        'Hazro (Tehsil)',
        'Jand (Tehsil)',
        'Pindi Gheb (Tehsil)',
        'Attock Cantt',
        'Mehria Town',
        'People Colony Attock',
      ]),
      'Mianwali': _areas('Punjab', 'Mianwali', 32.5839, 71.5370, const [
        'Mianwali City',
        'PAF Road',
        'Kamar Mushani',
        'Isa Khel (Tehsil)',
        'Piplan (Tehsil)',
        'Kalabagh',
        'Kundian',
        'Daud Khel',
        'Chashma',
        'Wan Bhachran',
        'Ballokhel Road',
        'Sargodha Road Mianwali',
      ]),
    },
    'Sindh': {
      'Karachi': _areas('Sindh', 'Karachi', 24.8607, 67.0011, const [
        'Karachi City',
        'DHA Defence',
        'Clifton',
        'Gulshan-e-Iqbal',
        'Gulistan-e-Jauhar',
        'North Nazimabad',
        'Saddar',
        'PECHS',
        'Korangi',
        'Malir',
        'Bahria Town Karachi',
        'Nazimabad',
        'Federal B Area',
        'North Karachi',
        'Scheme 33',
        'Shahrah-e-Faisal',
        'Tariq Road',
        'Bahadurabad',
        'Lyari',
        'Keamari',
        'Landhi',
        'Orangi Town',
        'Bin Qasim',
        'Gadap Town',
        'Defence View',
      ]),
      'Hyderabad': _areas('Sindh', 'Hyderabad', 25.3960, 68.3578, const [
        'Hyderabad City',
        'Latifabad',
        'Qasimabad',
        'Saddar',
        'Autobahn Road',
        'Hirabad',
        'Cantt Hyderabad',
        'Hala Naka',
        'Tando Jam',
        'Kotri',
        'Jamshoro Road',
        'Citizen Colony',
        'Wadhu Wah Road',
      ]),
      'Sukkur': _areas('Sindh', 'Sukkur', 27.7052, 68.8574, const [
        'Sukkur City',
        'Barrage Colony',
        'Military Road',
        'Minara Road',
        'New Pind',
        'Rohri (Taluka)',
        'Pano Aqil (Taluka)',
        'Salehpat (Taluka)',
        'Shikarpur Road',
        'Shahi Bazar Sukkur',
        'Clock Tower Sukkur',
      ]),
      'Larkana': _areas('Sindh', 'Larkana', 27.5590, 68.2120, const [
        'Larkana City',
        'Civil Lines',
        'Jinnah Bagh',
        'Station Road',
        'Dokri (Taluka)',
        'Ratodero (Taluka)',
        'Bakrani (Taluka)',
        'VIP Road Larkana',
        'Sachhal Colony',
        'Shahi Bazar',
      ]),
      'Mirpurkhas': _areas('Sindh', 'Mirpurkhas', 25.5276, 69.0159, const [
        'Mirpurkhas City',
        'Satellite Town',
        'Umerkot Road',
        'Station Road',
        'Digri (Taluka)',
        'Kot Ghulam Muhammad (Taluka)',
        'Jhuddo (Taluka)',
        'Sindhri (Taluka)',
        'M.A. Jinnah Road',
        'Hirabad Mirpurkhas',
      ]),
      'Nawabshah': _areas('Sindh', 'Nawabshah', 26.2442, 68.4100, const [
        'Nawabshah City',
        'Sakrand Road',
        'VIP Road',
        'Society',
        'Qazi Ahmed (Taluka)',
        'Sakrand (Taluka)',
        'Daur (Taluka)',
        'Masjid Road',
        'Chakra Bazar',
        'QUEST University Road',
      ]),
      'Thatta': _areas('Sindh', 'Thatta', 24.7461, 67.9243, const [
        'Thatta City',
        'Makli',
        'Main Bazar',
        'Ghorabari (Taluka)',
        'Keti Bunder (Taluka)',
        'Mirpur Sakro (Taluka)',
        'Dhabeji',
        'Gharo',
        'National Highway',
      ]),
      'Jacobabad': _areas('Sindh', 'Jacobabad', 28.2819, 68.4376, const [
        'Jacobabad City',
        'Civil Lines',
        'Quetta Road',
        'Garhi Khairo (Taluka)',
        'Thul (Taluka)',
        'Sarafa Bazar',
        'ADC Colony',
      ]),
    },
    'Balochistan': {
      'Quetta': _areas('Balochistan', 'Quetta', 30.1798, 66.9750, const [
        'Quetta City',
        'Jinnah Town',
        'Satellite Town',
        'Model Town',
        'Sariab Road',
        'Zarghoon Road',
        'Cantt',
        'Samungli Road',
        'Airport Road',
        'Brewery Road',
        'Shahbaz Town',
        'Chiltan Housing Scheme',
        'Kuchlak',
        'Hanna Urak',
        'Liaquat Bazar',
      ]),
      'Gwadar': _areas('Balochistan', 'Gwadar', 25.1264, 62.3225, const [
        'Gwadar City',
        'Marine Drive',
        'New Town',
        'Sanghar Housing',
        'Jiwani (Tehsil)',
        'Ormara (Tehsil)',
        'Pasni (Tehsil)',
        'Suntsar (Tehsil)',
        'Padizar',
        'Gwadar Port',
        'Coastal Highway',
      ]),
      'Turbat': _areas('Balochistan', 'Turbat', 26.0031, 63.0544, const [
        'Turbat City',
        'Main Bazar',
        'Satellite Town',
        'Absar',
        'Singanisar',
        'Hoshab',
        'Dasht',
        'Mand',
        'Tump',
      ]),
      'Khuzdar': _areas('Balochistan', 'Khuzdar', 27.8119, 66.6114, const [
        'Khuzdar City',
        'Civil Colony',
        'Quetta Road',
        'Naal (Tehsil)',
        'Wadh (Tehsil)',
        'Zehri (Tehsil)',
        'Rabia Khuzdari Road',
        'Azadi Chowk',
      ]),
      'Hub': _areas('Balochistan', 'Hub', 25.0258, 66.8906, const [
        'Hub City',
        'Hub Chowki',
        'RCD Highway',
        'Gadani',
        'Sonmiani',
        'Winder',
        'Lasbela Industrial Estate',
        'Sakran Road',
      ]),
      'Sibi': _areas('Balochistan', 'Sibi', 29.5430, 67.8773, const [
        'Sibi City',
        'Main Bazar',
        'Station Road',
        'Lehri (Tehsil)',
        'Kutmandai',
        'Sangan',
        'Jinnah Road Sibi',
      ]),
      'Chaman': _areas('Balochistan', 'Chaman', 30.9177, 66.4526, const [
        'Chaman City',
        'Mall Road',
        'Boghra Road',
        'Trunch Road',
        'Taj Road',
        'Pak-Afghan Border Road',
      ]),
    },
    'Islamabad': {
      'Islamabad': _areas('Islamabad', 'Islamabad', 33.6844, 73.0479, const [
        'F-6',
        'F-7',
        'F-8',
        'F-10',
        'F-11',
        'E-7',
        'E-11',
        'G-6',
        'G-7',
        'G-8',
        'G-9',
        'G-10',
        'G-11',
        'G-13',
        'G-15',
        'H-8',
        'H-9',
        'H-11',
        'H-12',
        'H-13',
        'I-8',
        'I-9',
        'I-10',
        'I-11',
        'I-14',
        'D-12',
        'B-17 Multi Gardens',
        'Blue Area',
        'Bahria Enclave',
        'DHA Islamabad',
        'Gulberg Greens',
        'Bani Gala',
        'Chak Shahzad',
        'Taramri',
        'Bhara Kahu',
        'Rawat',
        'Tarnol',
      ]),
    },
    'Gilgit-Baltistan': {
      'Gilgit': _areas('Gilgit-Baltistan', 'Gilgit', 35.9208, 74.3080, const [
        'Gilgit City',
        'Jutial',
        'Danyore',
        'Kashrote',
        'NLI Market',
        'Raja Bazar Gilgit',
        'Sonikot',
        'Konodas',
        'Amphary',
        'Nomal',
        'Bagrot',
      ]),
      'Skardu': _areas('Gilgit-Baltistan', 'Skardu', 35.2971, 75.6333, const [
        'Skardu City',
        'Main Bazar',
        'Hussainabad',
        'Satpara Road',
        'Yadgar Chowk',
        'Shangrila / Kachura',
        'Skardu Airport Road',
        'Aliabad Skardu',
        'Gamba',
      ]),
      'Hunza': _areas('Gilgit-Baltistan', 'Hunza', 36.3167, 74.6500, const [
        'Karimabad',
        'Aliabad',
        'Altit',
        'Baltit',
        'Ganish',
        'Gojal / Gulmit',
        'Passu',
        'Sost',
        'Attabad',
      ]),
      'Chilas': _areas('Gilgit-Baltistan', 'Chilas', 35.4206, 74.0967, const [
        'Chilas City',
        'Main Bazar',
        'Zero Point',
        'Karakoram Highway',
        'Babusar Road',
        'Thak',
        'Gonner Farm',
      ]),
    },
    'AJK': {
      'Muzaffarabad': _areas('AJK', 'Muzaffarabad', 34.3700, 73.4711, const [
        'Muzaffarabad City',
        'Chattar',
        'Chehla Bandi',
        'Upper Adda',
        'Domel',
        'Gojra',
        'Naluchi',
        'Madina Market',
        'Pattika',
        'Garhi Dupatta',
      ]),
      'Mirpur': _areas('AJK', 'Mirpur', 33.1484, 73.7518, const [
        'Mirpur City',
        'Sector F-1',
        'Sector F-2',
        'Sector F-3',
        'Sector B-4',
        'Allama Iqbal Road',
        'New Mirpur City',
        'Dadyal (Tehsil)',
        'Chaksawari (Tehsil)',
        'Islamgarh',
        'Mangla',
      ]),
      'Rawalakot': _areas('AJK', 'Rawalakot', 33.8578, 73.7604, const [
        'Rawalakot City',
        'Main Bazar',
        'Chotta Gala',
        'Poonch University Road',
        'Khaigala',
        'Thorar',
        'Banjosa',
        'Hajira (Tehsil)',
      ]),
      'Kotli': _areas('AJK', 'Kotli', 33.5184, 73.9022, const [
        'Kotli City',
        'Main Bazar',
        'Gulhar Sharif',
        'Fatehpur Thakiala (Tehsil)',
        'Sehnsa (Tehsil)',
        'Khuiratta (Tehsil)',
        'Charhoi (Tehsil)',
        'Pindi Road Kotli',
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

  static String provinceForDistrict(String district) {
    for (final entry in hierarchy.entries) {
      if (entry.value.containsKey(district)) {
        return entry.key;
      }
    }
    return 'All Pakistan';
  }

  static List<String> districtsFor(String province) {
    final normalized = normalizeProvince(province);
    if (normalized == 'All Pakistan') {
      return allDistricts;
    }
    return hierarchy[normalized]?.keys.toList() ?? const [];
  }

  static List<String> areasFor(String province, String district) {
    final normalized = normalizeProvince(province);
    if (district == 'All Districts') {
      if (normalized == 'All Pakistan') return const ['All Areas'];
      final map = hierarchy[normalized];
      if (map == null) return const ['All Areas'];
      return ['All Areas', ...map.values.expand((a) => a.map((e) => e.name))];
    }
    if (normalized != 'All Pakistan') {
      final areas = hierarchy[normalized]?[district];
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

  static String normalizeProvince(String raw) {
    final lower = raw.trim().toLowerCase();
    if (lower.isEmpty || lower == 'all pakistan') return 'All Pakistan';
    if (lower.contains('khyber') ||
        lower.contains('pakhtunkhwa') ||
        lower == 'kpk' ||
        lower == 'kp') {
      return 'KPK';
    }
    if (lower.contains('punjab')) return 'Punjab';
    if (lower.contains('sindh')) return 'Sindh';
    if (lower.contains('baloch')) return 'Balochistan';
    if (lower.contains('islamabad') || lower == 'ict') return 'Islamabad';
    if (lower.contains('gilgit') || lower == 'gb') return 'Gilgit-Baltistan';
    if (lower.contains('kashmir') || lower.contains('azad') || lower == 'ajk') {
      return 'AJK';
    }
    return raw.trim();
  }

  /// Merges dynamic locations managed in the Admin Portal (`GET /api/v1/locations/provinces`)
  /// into the in-memory Pakistan hierarchy so new areas/districts appear immediately.
  static void mergeRemoteLocations(List<dynamic> provincesTree) {
    for (final pNode in provincesTree.whereType<Map<String, dynamic>>()) {
      final province = normalizeProvince((pNode['province'] as String?) ?? '');
      if (province.isEmpty || province == 'All Pakistan') continue;
      final pMap = hierarchy.putIfAbsent(province, () => {});
      final districts = pNode['districts'] as List<dynamic>? ?? const [];
      for (final dNode in districts.whereType<Map<String, dynamic>>()) {
        final district = ((dNode['district'] as String?) ?? '').trim();
        if (district.isEmpty) continue;
        final existing = pMap[district] ?? const <PakistanArea>[];
        final merged = List<PakistanArea>.from(existing);
        final areas = dNode['areas'] as List<dynamic>? ?? const [];
        for (final aNode in areas.whereType<Map<String, dynamic>>()) {
          final areaName = ((aNode['area'] as String?) ?? '').trim();
          if (areaName.isEmpty) continue;
          final lat = (aNode['latitude'] as num?)?.toDouble() ?? 32.6079;
          final lng = (aNode['longitude'] as num?)?.toDouble() ?? 70.9114;
          final idx = merged.indexWhere(
            (e) => e.name.toLowerCase() == areaName.toLowerCase(),
          );
          final entry = PakistanArea(
            name: areaName,
            district: district,
            province: province,
            latitude: lat,
            longitude: lng,
          );
          if (idx >= 0) {
            merged[idx] = entry;
          } else {
            merged.add(entry);
          }
        }
        pMap[district] = merged;
      }
    }
  }

  static bool isInsidePakistan(double latitude, double longitude) {
    return latitude >= 23.5 &&
        latitude <= 37.2 &&
        longitude >= 60.8 &&
        longitude <= 77.9;
  }

  static PakistanArea? nearestAreaWithin(
    double latitude,
    double longitude, {
    double maxKm = 35.0,
  }) {
    if (!isInsidePakistan(latitude, longitude)) return null;
    final areas = allAreas;
    PakistanArea? best;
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
    if (best != null && bestDist <= maxKm) return best;
    return null;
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
