import '../models/marketplace_models.dart';
import '../theme/app_theme.dart';

/// Separated demonstration / dummy catalog for client preview.
///
/// Kept isolated from live backend/user-created records so production data
/// is never overwritten or deleted.
abstract final class DummyCatalog {
  static const String bikeImage = AppTheme.onboardingBikeAsset;
  static const String carImage = 'assets/images/products/car_alto.jpg';
  static const String mobileImage = 'assets/images/products/mobile_a54.jpg';
  static const String propertyImage = 'assets/images/products/property_house.jpg';
  static const String shoesImage = 'assets/images/products/shoes_sneakers.jpg';
  static const String tractorImage =
      'assets/images/categories/cat_agriculture.jpg';
  static const String clothingImage =
      'assets/images/categories/cat_clothing.jpg';
  static const String groceryImage =
      'assets/images/categories/cat_grocery.jpg';
  static const String furnitureImage =
      'assets/images/banners/banner_furniture.jpg';
  static const String electronicsImage =
      'assets/images/banners/banner_electronics.jpg';

  static List<ListingItem> buildInitialListings() {
    return const [
      ListingItem(
        id: 'cg125',
        title: 'Honda CG 125 2023 Red — First Owner',
        pricePkr: 285000,
        category: 'Motorcycles',
        province: 'KPK',
        district: 'Lakki Marwat',
        area: 'Lakki City',
        timeAgo: '15 mins ago',
        postedLabel: 'Posted Today, 10:15 AM',
        description:
            'First owner Honda CG 125 (2023 model) in genuine red color. '
            'Driven only 6,400 km locally in Lakki Marwat with original smart card and file.',
        sellerName: 'Tariq Mahmood',
        sellerPhone: '0300-5551234',
        sellerSince: 'Member since 2024',
        images: [bikeImage],
        isFeatured: true,
        isNegotiable: true,
      ),
      ListingItem(
        id: 'alto',
        title: 'Suzuki Alto VXL AGS 2022 White',
        pricePkr: 2650000,
        category: 'Vehicles',
        province: 'KPK',
        district: 'Peshawar',
        area: 'Hayatabad',
        timeAgo: '3 hours ago',
        postedLabel: 'Posted Today, 07:30 AM',
        description:
            'Bumper-to-bumper genuine condition Suzuki Alto VXL automatic. '
            'Low mileage, chilled AC, Islamabad registered with biometric on spot.',
        sellerName: 'Imran Qureshi',
        sellerPhone: '0333-9123456',
        sellerSince: 'Member since 2023',
        images: [carImage],
        isFeatured: true,
        isNegotiable: true,
      ),
      ListingItem(
        id: 'a54',
        title: 'Samsung Galaxy A54 5G 256GB PTA Approved',
        pricePkr: 84000,
        category: 'Mobiles',
        province: 'Punjab',
        district: 'Lahore',
        area: 'Gulberg III',
        timeAgo: 'Yesterday',
        postedLabel: 'Posted Yesterday',
        description:
            'Official PTA approved Samsung Galaxy A54 5G (8GB/256GB) with original box '
            'and Type-C cable. Scratchless 10/10 condition.',
        sellerName: 'Sadia Nawaz',
        sellerPhone: '0321-4567890',
        sellerSince: 'Member since 2022',
        images: [mobileImage],
      ),
      ListingItem(
        id: 'tractor',
        title: 'Massey Ferguson 240 Tractor 2019 Model',
        pricePkr: 1480000,
        category: 'Agriculture',
        province: 'KPK',
        district: 'Lakki Marwat',
        area: 'Serai Naurang',
        timeAgo: '1 hour ago',
        postedLabel: 'Posted Today, 09:20 AM',
        description:
            'Well-maintained farm tractor with 80% rear tires, strong engine, and '
            'smooth hydraulic lift. Ready for field work.',
        sellerName: 'Bilal Khan',
        sellerPhone: '0301-8884321',
        sellerSince: 'Member since 2021',
        images: [tractorImage],
      ),
      ListingItem(
        id: 'house_lakki',
        title: '5 Marla Double-Story House — Main Bazar',
        pricePkr: 8500000,
        category: 'Property',
        province: 'KPK',
        district: 'Lakki Marwat',
        area: 'Lakki City',
        timeAgo: '5 hours ago',
        postedLabel: 'Posted Today, 05:30 AM',
        description:
            'Newly constructed 5 Marla residential house with 4 bedrooms, car porch, '
            'solar wiring, and sweet water bore.',
        sellerName: 'Haji Akbar',
        sellerPhone: '0345-7771122',
        sellerSince: 'Member since 2020',
        images: [propertyImage],
      ),
      ListingItem(
        id: 'shoes_nike',
        title: 'Breathable Running Sneakers — Size 42',
        pricePkr: 5400,
        category: 'Shoes',
        province: 'Punjab',
        district: 'Rawalpindi',
        area: 'Saddar',
        timeAgo: '2 hours ago',
        postedLabel: 'Posted Today',
        description:
            'Lightweight cushioned mesh running shoes, brand new in box. '
            'Available in EU 41, 42, and 43.',
        sellerName: 'Usman Footwear',
        sellerPhone: '0312-6644321',
        sellerSince: 'Member since 2024',
        images: [shoesImage],
      ),
      ListingItem(
        id: 'kurta_cotton',
        title: 'Men’s Egyptian Cotton Shalwar Kameez',
        pricePkr: 3800,
        category: 'Clothing',
        province: 'KPK',
        district: 'Peshawar',
        area: 'University Road',
        timeAgo: '4 hours ago',
        postedLabel: 'Posted Today',
        description:
            'Premium stitched summer cotton suit with fine collar finishing. '
            'Available in medium, large, and XL.',
        sellerName: 'Khyber Fabrics',
        sellerPhone: '0315-9901122',
        sellerSince: 'Member since 2023',
        images: [clothingImage],
      ),
      ListingItem(
        id: 'laptop_hp',
        title: 'HP EliteBook 840 G7 Core i5 10th Gen',
        pricePkr: 92000,
        category: 'Electronics',
        province: 'Sindh',
        district: 'Karachi',
        area: 'Gulshan-e-Iqbal',
        timeAgo: '6 hours ago',
        postedLabel: 'Posted Today',
        description:
            '16GB RAM, 512GB NVMe SSD, 14-inch FHD IPS display, backlit keyboard, '
            'and original HP 65W charger.',
        sellerName: 'TechZone PK',
        sellerPhone: '0331-2233445',
        sellerSince: 'Member since 2022',
        images: [electronicsImage],
      ),
      ListingItem(
        id: 'grocery_basmati',
        title: 'Super Kernel Basmati Rice 10kg + Cooking Oil',
        pricePkr: 4650,
        category: 'Grocery',
        province: 'KPK',
        district: 'Lakki Marwat',
        area: 'Lakki City',
        timeAgo: '3 hours ago',
        postedLabel: 'Posted Today',
        description:
            'Aged extra-long grain Super Kernel Basmati rice (10kg bag) with 2L '
            'pure cooking oil bundle.',
        sellerName: 'Al-Madina Mart',
        sellerPhone: '0302-4455667',
        sellerSince: 'Member since 2024',
        images: [groceryImage],
      ),
      ListingItem(
        id: 'sofa_5seater',
        title: '5-Seater Modern Fabric Sofa Set',
        pricePkr: 55000,
        category: 'Furniture',
        province: 'KPK',
        district: 'Lakki Marwat',
        area: 'Tajazai',
        timeAgo: '1 day ago',
        postedLabel: 'Posted Yesterday',
        description:
            'Solid sheesham wood frame 5-seater fabric sofa set in olive-grey tone. '
            'Clean foam cushions, lightly used.',
        sellerName: 'Tariq Mahmood',
        sellerPhone: '0300-5551234',
        sellerSince: 'Member since 2024',
        images: [furnitureImage],
        status: PostStatus.draft,
      ),
      ListingItem(
        id: 'cd70_sold',
        title: 'Honda CD 70 2021 — Original Condition',
        pricePkr: 118000,
        category: 'Motorcycles',
        province: 'KPK',
        district: 'Lakki Marwat',
        area: 'Lakki City',
        timeAgo: 'Dec 1',
        postedLabel: 'Sold on Dec 1',
        description: 'Clean Honda CD 70 2021 sold locally in Lakki City.',
        sellerName: 'Tariq Mahmood',
        sellerPhone: '0300-5551234',
        sellerSince: 'Member since 2024',
        images: [bikeImage],
        status: PostStatus.sold,
      ),
    ];
  }
}
