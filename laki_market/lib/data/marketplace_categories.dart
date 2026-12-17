import 'package:flutter/material.dart';

class CategoryVisualItem {
  const CategoryVisualItem({
    required this.name,
    required this.imagePath,
    required this.icon,
    required this.enHint,
    required this.urHint,
  });

  final String name;
  final String imagePath;
  final IconData icon;
  final String enHint;
  final String urHint;
}

class SubcategoryVisualItem {
  const SubcategoryVisualItem({
    required this.name,
    required this.imagePath,
    required this.icon,
  });

  final String name;
  final String imagePath;
  final IconData icon;
}

/// OLX-style Category -> Subcategory mapping with visual images and bilingual hints.
abstract final class MarketplaceCategories {
  static const List<CategoryVisualItem> visualCategories = [
    CategoryVisualItem(
      name: 'Mobiles',
      imagePath: 'assets/images/categories/cat_mobiles.png',
      icon: Icons.smartphone,
      enHint:
          'Mention brand, model, storage, PTA status, battery and accessories.',
      urHint:
          'برانڈ، ماڈل، اسٹوریج، پی ٹی اے، بیٹری اور ساتھ ملنے والی چیزوں کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Vehicles',
      imagePath: 'assets/images/categories/cat_vehicles.png',
      icon: Icons.directions_car,
      enHint:
          'Mention model, year, mileage, condition and registration details.',
      urHint:
          'ماڈل، سال، مائلیج، حالت اور رجسٹریشن کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Property for Sale',
      imagePath: 'assets/images/categories/cat_property.png',
      icon: Icons.home_work_outlined,
      enHint:
          'Mention marla/sq ft size, rooms, location, registry/intiqal and utilities.',
      urHint:
          'مرلہ یا رقبہ، کمرے، لوکیشن، رجسٹری یا انتقال اور سہولیات کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Property for Rent',
      imagePath: 'assets/images/products/property_house.jpg',
      icon: Icons.house_outlined,
      enHint:
          'Mention monthly rent, advance/security, marla/sq ft, rooms and utilities.',
      urHint:
          'ماہانہ کرایہ، ایڈوانس، مرلہ یا رقبہ، کمرے اور سہولیات کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Electronics & Home Appliances',
      imagePath: 'assets/images/categories/cat_electronics.png',
      icon: Icons.devices_other,
      enHint: 'Mention brand, model, specifications and condition.',
      urHint: 'برانڈ، ماڈل، خصوصیات اور حالت کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Bikes',
      imagePath: 'assets/images/categories/cat_motorcycles.png',
      icon: Icons.two_wheeler,
      enHint:
          'Mention bike model, year, engine condition, mileage and documents.',
      urHint:
          'موٹر سائیکل کا ماڈل، سال، انجن کی حالت، مائلیج اور کاغذات کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Business, Industrial & Agriculture',
      imagePath: 'assets/images/categories/cat_agriculture.png',
      icon: Icons.agriculture,
      enHint: 'Mention machinery/equipment/crop type, model year and condition.',
      urHint: 'مشینری، کاروباری سامان یا فصل کی قسم، ماڈل اور حالت لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Services',
      imagePath: 'assets/images/categories/cat_services.png',
      icon: Icons.handyman_outlined,
      enHint: 'Mention service scope, experience, service area and rates.',
      urHint: 'سروس کی نوعیت، تجربہ، علاقہ اور فیس کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Jobs',
      imagePath: 'assets/images/categories/cat_jobs.png',
      icon: Icons.work_outline,
      enHint: 'Mention job role, required experience, timing and salary range.',
      urHint: 'ملازمت کا عہدہ، تجربہ، اوقات اور تنخواہ کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Animals',
      imagePath: 'assets/images/categories/cat_animals.png',
      icon: Icons.pets_outlined,
      enHint: 'Mention breed, age, health/vaccination and milk/weight details.',
      urHint: 'نسل، عمر، صحت یا ویکسینیشن اور وزن کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Furniture & Home Decor',
      imagePath: 'assets/images/categories/cat_furniture.png',
      icon: Icons.chair_outlined,
      enHint: 'Mention wood/material, dimensions, seating and condition.',
      urHint: 'لکڑی یا مٹیریل، سائز، سیٹنگ اور حالت کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Fashion & Beauty',
      imagePath: 'assets/images/categories/cat_clothing.png',
      icon: Icons.checkroom,
      enHint: 'Mention brand, size, fabric/material, color and condition.',
      urHint: 'برانڈ، سائز، کپڑا یا مٹیریل، رنگ اور حالت کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Books, Sports & Hobbies',
      imagePath: 'assets/images/categories/cat_books_sports.png',
      icon: Icons.menu_book_outlined,
      enHint: 'Mention title/brand, edition or size, and overall condition.',
      urHint: 'کتاب یا سامان کا نام، ایڈیشن یا سائز اور حالت کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Kids',
      imagePath: 'assets/images/categories/cat_kids.png',
      icon: Icons.toys_outlined,
      enHint: 'Mention age group, brand, safety/condition and included items.',
      urHint: 'بچوں کی عمر، برانڈ، حالت اور ساتھ ملنے والی چیزوں کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Other',
      imagePath: 'assets/images/categories/cat_other.png',
      icon: Icons.category_outlined,
      enHint: 'Mention item name, key features, usage and condition.',
      urHint: 'چیز کا نام، اہم خصوصیات، استعمال اور حالت کی تفصیل لکھیں۔',
    ),
  ];

  static const Map<String, List<String>> subcategoriesByCategory = {
    'Bikes': [
      'Standard Bikes',
      'Heavy Bikes',
      'Electric Bikes',
      'Scooters',
      'Bike Parts',
    ],
    'Vehicles': [
      'Cars',
      'Tractors & Trailers',
      'Rickshaws & Chingchi',
      'Buses & Vans',
      'Spare Parts',
    ],
    'Mobiles': [
      'Mobile Phones',
      'Tablets',
      'Smart Watches',
      'Accessories',
    ],
    'Electronics & Home Appliances': [
      'Laptops & Computers',
      'TV, Video & Audio',
      'AC & Coolers',
      'Fridges & Freezers',
      'Kitchen Appliances',
      'Solar & Inverters',
    ],
    'Fashion & Beauty': [
      'Men Clothing',
      'Women Clothing',
      'Shoes & Sneakers',
      'Watches & Jewelry',
      'Makeup & Skincare',
    ],
    'Furniture & Home Decor': [
      'Sofa & Chairs',
      'Beds & Wardrobes',
      'Tables & Dining',
      'Home Decor',
    ],
    'Business, Industrial & Agriculture': [
      'Business for Sale',
      'Industrial Machinery',
      'Farm Machinery',
      'Seeds & Fertilizers',
      'Food & Grocery',
    ],
    'Property for Sale': [
      'Houses',
      'Plots & Land',
      'Apartments & Flats',
      'Shops & Offices',
      'Portions & Rooms',
    ],
    'Property for Rent': [
      'Houses for Rent',
      'Portions & Rooms',
      'Apartments & Flats',
      'Shops & Offices',
      'Hostels & PG',
    ],
    'Jobs': [
      'Security Guard',
      'Waiter',
      'Cook / Chef',
      'Helper',
      'Driver',
      'Delivery Rider',
      'Office Boy',
      'Cleaner',
      'Sales & Marketing',
      'IT & Software',
      'Teaching & Education',
      'Other Jobs',
    ],
    'Services': [
      'Home Repair & Plumbing',
      'Electrician & AC',
      'Transport & Shifting',
      'Tuition & Training',
      'Other Services',
    ],
    'Animals': [
      'Livestock (Cattle & Goats)',
      'Poultry & Birds',
      'Pets & Cats/Dogs',
      'Animal Feed & Accessories',
    ],
    'Pharmacy & Medical': [
      'Medicines',
      'Medical Devices',
      'First Aid & Surgical',
      'Vitamins & Supplements',
    ],
    'Bakery & Sweets': [
      'Cakes & Pastries',
      'Traditional Sweets',
      'Bread & Biscuits',
      'Snacks & Namkeen',
    ],
    'Jewellery & Watches': [
      'Watches',
      'Gold & Silver Jewellery',
      'Artificial Jewellery',
      'Rings & Bracelets',
    ],
    'Books & Stationery': [
      'School & College Books',
      'Notebooks & Registers',
      'Pens & Office Supplies',
      'Islamic & Literature Books',
    ],
    'Sports & Fitness': [
      'Cricket & Football Gear',
      'Gym & Dumbbells',
      'Sportswear',
      'Cycles & Outdoor',
    ],
    'Solar & Energy': [
      'Solar Panels',
      'Solar Inverters',
      'Batteries & UPS',
      'Solar Lights & Fans',
    ],
    'Building & Sanitary': [
      'Tiles & Marble',
      'Sanitary & Faucets',
      'Paint & Cement',
      'Pipes & Fittings',
    ],
    'Computers': [
      'Laptops',
      'Desktop PCs',
      'Monitors & Printers',
      'Computer Accessories',
    ],
    'Home Appliances': [
      'Fridges & Freezers',
      'AC & Coolers',
      'Washing Machines',
      'Kitchen Appliances',
    ],
    'Cosmetics': [
      'Makeup',
      'Skincare',
      'Perfumes & Fragrances',
      'Hair Care',
    ],
    'Hardware': [
      'Power Tools',
      'Hand Tools',
      'Locks & Hinges',
      'Electrical Hardware',
    ],
    'Auto Parts': [
      'Car Parts & Tyres',
      'Bike Parts',
      'Engine Oils & Batteries',
      'Car Accessories',
    ],
    'Books, Sports & Hobbies': [
      'Books & Magazines',
      'Gym & Fitness',
      'Cricket & Sports Gear',
      'Musical Instruments',
    ],
    'Kids': [
      'Toys & Games',
      'Prams & Walkers',
      'Kids Furniture',
      'Kids Clothing',
      'Kids Bikes & Cycles',
    ],
    'Other': [
      'General Items',
      'Collectibles',
      'Miscellaneous',
    ],
    'Mobile Phones': [
      'Smartphones',
      'Feature Phones',
      'Tablets',
      'Smart Watches',
      'Mobile Accessories',
    ],
    'Clothing': [
      'Men Clothing',
      'Women Clothing',
      'Kids Clothing',
      'Shalwar Kameez & Traditional',
      'Winter Wear',
    ],
    'Shoes': [
      'Men Shoes',
      'Women Shoes',
      'Sports & Sneakers',
      'Sandals & Chappal',
      'Kids Shoes',
    ],
    'Grocery': [
      'Grains & Rice',
      'Cooking Oil & Ghee',
      'Spices & Masala',
      'Dry Fruits',
      'Beverages & Snacks',
    ],
    'Agriculture': [
      'Seeds & Fertilizers',
      'Farm Machinery',
      'Irrigation & Tools',
      'Crops & Produce',
    ],
    'Livestock': [
      'Cattle & Buffaloes',
      'Goats & Sheep',
      'Poultry & Birds',
      'Animal Feed & Accessories',
    ],
  };

  static String normalizeCategory(String category) {
    switch (category) {
      case 'Motorcycles':
        return 'Bikes';
      case 'Property':
        return 'Property for Sale';
      case 'Electronics':
        return 'Electronics & Home Appliances';
      case 'Furniture':
      case 'Home':
        return 'Furniture & Home Decor';
      case 'Clothing':
      case 'Shoes':
      case 'Fashion':
      case 'Beauty':
        return 'Fashion & Beauty';
      case 'Agriculture':
      case 'Grocery':
        return 'Business, Industrial & Agriculture';
      case 'Books & Sports':
        return 'Books, Sports & Hobbies';
      default:
        return category;
    }
  }

  static CategoryVisualItem metaFor(String category) {
    final normalized = normalizeCategory(category);
    return visualCategories.firstWhere(
      (c) => c.name == normalized,
      orElse: () => visualCategories.last,
    );
  }

  static List<String> subcategoriesFor(String category) {
    final direct = subcategoriesByCategory[category];
    if (direct != null) {
      return direct.contains('Other') ? direct : [...direct, 'Other'];
    }
    final normalized = normalizeCategory(category);
    final list = subcategoriesByCategory[normalized] ?? const ['General Items'];
    return list.contains('Other') ? list : [...list, 'Other'];
  }

  static const Map<String, String> subcategoryImageMap = {
    // Motorcycles
    'Standard Bikes': 'assets/images/onboarding_bike.jpg',
    'Heavy Bikes': 'assets/images/categories/cat_motorcycles.png',
    'Electric Bikes': 'assets/images/categories/cat_motorcycles.png',
    'Scooters': 'assets/images/onboarding_bike.jpg',
    'Bike Parts': 'assets/images/categories/cat_auto_parts.png',
    // Vehicles
    'Cars': 'assets/images/products/car_alto.jpg',
    'Tractors & Trailers': 'assets/images/products/tractor_mf240.svg',
    'Rickshaws & Chingchi': 'assets/images/banners/banner_vehicles.jpg',
    'Buses & Vans': 'assets/images/categories/cat_vehicles.png',
    'Spare Parts': 'assets/images/categories/cat_auto_parts.png',
    // Mobiles
    'Mobile Phones': 'assets/images/products/mobile_a54.jpg',
    'Tablets': 'assets/images/products/sub_tablet.jpg',
    'Smart Watches': 'assets/images/products/sub_smart_watch.jpg',
    'Accessories': 'assets/images/products/sub_mobile_accessories.jpg',
    // Electronics
    'Laptops & Computers': 'assets/images/categories/cat_computers.png',
    'TV, Video & Audio': 'assets/images/products/sub_tv_audio.jpg',
    'AC & Coolers': 'assets/images/products/sub_ac_cooler.jpg',
    'Fridges & Freezers': 'assets/images/products/sub_fridge.jpg',
    'Kitchen Appliances': 'assets/images/products/sub_kitchen.jpg',
    'Solar & Inverters': 'assets/images/products/sub_solar.jpg',
    // Shoes
    'Men Shoes': 'assets/images/categories/cat_shoes.png',
    'Women Shoes': 'assets/images/categories/cat_shoes.png',
    'Sports & Sneakers': 'assets/images/products/shoes_sneakers.jpg',
    'Sandals & Chappal': 'assets/images/categories/cat_shoes.png',
    // Clothing
    'Men Clothing': 'assets/images/categories/cat_clothing.png',
    'Women Clothing': 'assets/images/categories/cat_clothing.png',
    'Kids Clothing': 'assets/images/categories/cat_kids.png',
    'Shalwar Kameez & Traditional': 'assets/images/products/clothing_kurta.svg',
    // Grocery
    'Grains & Rice': 'assets/images/products/grocery_basmati.svg',
    'Cooking Oil & Ghee': 'assets/images/categories/cat_grocery.png',
    'Dry Fruits': 'assets/images/categories/cat_grocery.png',
    'Organic & Farm Fresh': 'assets/images/categories/cat_agriculture.png',
    // Furniture
    'Sofa & Chairs': 'assets/images/categories/cat_furniture.png',
    'Beds & Wardrobes': 'assets/images/products/sub_bed_wardrobe.jpg',
    'Tables & Dining': 'assets/images/products/furniture_sofa.svg',
    'Home Decor': 'assets/images/banners/banner_furniture.jpg',
    // Agriculture
    'Seeds & Fertilizers': 'assets/images/categories/cat_agriculture.png',
    'Farm Machinery': 'assets/images/products/tractor_mf240.svg',
    'Irrigation & Tools': 'assets/images/categories/cat_hardware.png',
    'Crops & Produce': 'assets/images/products/grocery_basmati.svg',
    // Property for Sale & Rent
    'Houses': 'assets/images/products/property_house.jpg',
    'Houses for Rent': 'assets/images/products/property_house.jpg',
    'Plots & Land': 'assets/images/categories/cat_property.png',
    'Apartments & Flats': 'assets/images/banners/banner_furniture.jpg',
    'Property for Rent': 'assets/images/banners/banner_furniture.jpg',
    'Shops & Offices': 'assets/images/categories/cat_property.png',
    'Portions & Rooms': 'assets/images/products/sub_bed_wardrobe.jpg',
    'Hostels & PG': 'assets/images/products/sub_bed_wardrobe.jpg',
    // Jobs
    'Security Guard': 'assets/images/categories/cat_jobs.png',
    'Waiter': 'assets/images/products/sub_kitchen.jpg',
    'Cook / Chef': 'assets/images/products/sub_kitchen.jpg',
    'Helper': 'assets/images/categories/cat_hardware.png',
    'Driver': 'assets/images/products/car_alto.jpg',
    'Delivery Rider': 'assets/images/categories/cat_motorcycles.png',
    'Office Boy': 'assets/images/categories/cat_jobs.png',
    'Cleaner': 'assets/images/categories/cat_services.png',
    'Sales & Marketing': 'assets/images/categories/cat_jobs.png',
    'IT & Software': 'assets/images/categories/cat_computers.png',
    'Teaching & Education': 'assets/images/categories/cat_books_sports.png',
    'Drivers & Delivery': 'assets/images/products/car_alto.jpg',
    'Other Jobs': 'assets/images/categories/cat_jobs.png',
    // Services
    'Home Repair & Plumbing': 'assets/images/categories/cat_hardware.png',
    'Electrician & AC': 'assets/images/products/sub_ac_cooler.jpg',
    'Transport & Shifting': 'assets/images/categories/cat_vehicles.png',
    'Tuition & Training': 'assets/images/categories/cat_books_sports.png',
    'Other Services': 'assets/images/categories/cat_services.png',
    // Animals
    'Livestock (Cattle & Goats)': 'assets/images/categories/cat_animals.png',
    'Poultry & Birds': 'assets/images/categories/cat_animals.png',
    'Pets & Cats/Dogs': 'assets/images/categories/cat_animals.png',
    'Animal Feed & Accessories': 'assets/images/categories/cat_grocery.png',
    // Books & Sports
    'Books & Magazines': 'assets/images/categories/cat_books_sports.png',
    'Gym & Fitness': 'assets/images/products/sub_gym_fitness.jpg',
    'Cricket & Sports Gear': 'assets/images/products/sub_gym_fitness.jpg',
    'Musical Instruments': 'assets/images/products/sub_tv_audio.jpg',
    // Fashion & Beauty
    'Shoes & Sneakers': 'assets/images/products/shoes_sneakers.jpg',
    'Watches & Jewelry': 'assets/images/products/sub_watch_jewelry.jpg',
    'Makeup & Skincare': 'assets/images/products/sub_makeup.jpg',
    // Business, Industrial & Agriculture
    'Business for Sale': 'assets/images/categories/cat_jobs.png',
    'Industrial Machinery': 'assets/images/categories/cat_hardware.png',
    'Food & Grocery': 'assets/images/categories/cat_grocery.png',
    // Kids
    'Toys & Games': 'assets/images/categories/cat_kids.png',
    'Prams & Walkers': 'assets/images/categories/cat_kids.png',
    'Kids Furniture': 'assets/images/categories/cat_furniture.png',
    'Kids Bikes & Cycles': 'assets/images/onboarding_bike.jpg',
    // Other
    'General Items': 'assets/images/categories/cat_other.png',
    'Collectibles': 'assets/images/categories/cat_other.png',
    'Miscellaneous': 'assets/images/categories/cat_other.png',
  };

  static List<SubcategoryVisualItem> visualSubcategoriesFor(String category) {
    final parent = metaFor(category);
    return subcategoriesFor(category)
        .map(
          (sub) => SubcategoryVisualItem(
            name: sub,
            imagePath: sub == 'Other'
                ? 'assets/images/categories/cat_other.png'
                : (subcategoryImageMap[sub] ?? parent.imagePath),
            icon: sub == 'Other' ? Icons.more_horiz : parent.icon,
          ),
        )
        .toList();
  }
}
