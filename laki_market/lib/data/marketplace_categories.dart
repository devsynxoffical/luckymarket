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
      imagePath: 'assets/images/categories/cat_mobiles.jpg',
      icon: Icons.smartphone,
      enHint:
          'Mention brand, model, storage, PTA status, battery and accessories.',
      urHint:
          'برانڈ، ماڈل، اسٹوریج، پی ٹی اے، بیٹری اور ساتھ ملنے والی چیزوں کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Vehicles',
      imagePath: 'assets/images/categories/cat_vehicles.jpg',
      icon: Icons.directions_car,
      enHint:
          'Mention model, year, mileage, condition and registration details.',
      urHint:
          'ماڈل، سال، مائلیج، حالت اور رجسٹریشن کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Property',
      imagePath: 'assets/images/categories/cat_property.jpg',
      icon: Icons.home_work_outlined,
      enHint:
          'Mention marla/sq ft size, rooms, sale/rent, location and utilities.',
      urHint:
          'مرلہ یا رقبہ، کمرے، خرید و فروخت یا کرایہ، لوکیشن اور سہولیات لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Electronics & Home Appliances',
      imagePath: 'assets/images/categories/cat_electronics.jpg',
      icon: Icons.devices_other,
      enHint: 'Mention brand, model, specifications and condition.',
      urHint: 'برانڈ، ماڈل، خصوصیات اور حالت کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Bikes',
      imagePath: 'assets/images/categories/cat_motorcycles.jpg',
      icon: Icons.two_wheeler,
      enHint:
          'Mention bike model, year, engine condition, mileage and documents.',
      urHint:
          'موٹر سائیکل کا ماڈل، سال، انجن کی حالت، مائلیج اور کاغذات کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Business, Industrial & Agriculture',
      imagePath: 'assets/images/categories/cat_agriculture.jpg',
      icon: Icons.agriculture,
      enHint: 'Mention machinery/equipment/crop type, model year and condition.',
      urHint: 'مشینری، کاروباری سامان یا فصل کی قسم، ماڈل اور حالت لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Services',
      imagePath: 'assets/images/categories/cat_services.jpg',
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
      imagePath: 'assets/images/categories/cat_clothing.jpg',
      icon: Icons.checkroom,
      enHint: 'Mention brand, size, fabric/material, color and condition.',
      urHint: 'برانڈ، سائز، کپڑا یا مٹیریل، رنگ اور حالت کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Books, Sports & Hobbies',
      imagePath: 'assets/images/categories/cat_books_sports.jpg',
      icon: Icons.menu_book_outlined,
      enHint: 'Mention title/brand, edition or size, and overall condition.',
      urHint: 'کتاب یا سامان کا نام، ایڈیشن یا سائز اور حالت کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Kids',
      imagePath: 'assets/images/categories/cat_kids.jpg',
      icon: Icons.toys_outlined,
      enHint: 'Mention age group, brand, safety/condition and included items.',
      urHint: 'بچوں کی عمر، برانڈ، حالت اور ساتھ ملنے والی چیزوں کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Other',
      imagePath: 'assets/images/categories/cat_other.jpg',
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
    'Property': [
      'Houses',
      'Plots & Land',
      'Apartments & Flats',
      'Property for Rent',
      'Shops & Offices',
      'Portions & Rooms',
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
  };

  static String normalizeCategory(String category) {
    switch (category) {
      case 'Motorcycles':
        return 'Bikes';
      case 'Property for Sale':
      case 'Property for Rent':
        return 'Property';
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
    final normalized = normalizeCategory(category);
    final list = subcategoriesByCategory[normalized] ?? const ['General Items'];
    return list.contains('Other') ? list : [...list, 'Other'];
  }

  static const Map<String, String> subcategoryImageMap = {
    // Motorcycles
    'Standard Bikes': 'assets/images/onboarding_bike.jpg',
    'Heavy Bikes': 'assets/images/categories/cat_motorcycles.jpg',
    'Electric Bikes': 'assets/images/onboarding_bike.jpg',
    'Scooters': 'assets/images/categories/cat_motorcycles.jpg',
    'Bike Parts': 'assets/images/categories/cat_services.jpg',
    // Vehicles
    'Cars': 'assets/images/products/car_alto.jpg',
    'Tractors & Trailers': 'assets/images/products/tractor_mf240.svg',
    'Rickshaws & Chingchi': 'assets/images/banners/banner_vehicles.jpg',
    'Buses & Vans': 'assets/images/categories/cat_vehicles.jpg',
    'Spare Parts': 'assets/images/categories/cat_services.jpg',
    // Mobiles
    'Mobile Phones': 'assets/images/products/mobile_a54.jpg',
    'Tablets': 'assets/images/products/sub_tablet.jpg',
    'Smart Watches': 'assets/images/products/sub_smart_watch.jpg',
    'Accessories': 'assets/images/products/sub_mobile_accessories.jpg',
    // Electronics
    'Laptops & Computers': 'assets/images/products/electronics_laptop.svg',
    'TV, Video & Audio': 'assets/images/products/sub_tv_audio.jpg',
    'AC & Coolers': 'assets/images/products/sub_ac_cooler.jpg',
    'Fridges & Freezers': 'assets/images/products/sub_fridge.jpg',
    'Kitchen Appliances': 'assets/images/products/sub_kitchen.jpg',
    'Solar & Inverters': 'assets/images/products/sub_solar.jpg',
    // Shoes
    'Men Shoes': 'assets/images/categories/cat_shoes.jpg',
    'Women Shoes': 'assets/images/categories/cat_shoes.jpg',
    'Sports & Sneakers': 'assets/images/products/shoes_sneakers.jpg',
    'Sandals & Chappal': 'assets/images/categories/cat_shoes.jpg',
    // Clothing
    'Men Clothing': 'assets/images/categories/cat_clothing.jpg',
    'Women Clothing': 'assets/images/categories/cat_clothing.jpg',
    'Kids Clothing': 'assets/images/categories/cat_clothing.jpg',
    'Shalwar Kameez & Traditional': 'assets/images/products/clothing_kurta.svg',
    // Grocery
    'Grains & Rice': 'assets/images/products/grocery_basmati.svg',
    'Cooking Oil & Ghee': 'assets/images/categories/cat_grocery.jpg',
    'Dry Fruits': 'assets/images/categories/cat_grocery.jpg',
    'Organic & Farm Fresh': 'assets/images/categories/cat_agriculture.jpg',
    // Furniture
    'Sofa & Chairs': 'assets/images/products/furniture_sofa.svg',
    'Beds & Wardrobes': 'assets/images/products/sub_bed_wardrobe.jpg',
    'Tables & Dining': 'assets/images/categories/cat_furniture.png',
    'Home Decor': 'assets/images/banners/banner_furniture.jpg',
    // Agriculture
    'Seeds & Fertilizers': 'assets/images/categories/cat_agriculture.jpg',
    'Farm Machinery': 'assets/images/products/tractor_mf240.svg',
    'Irrigation & Tools': 'assets/images/categories/cat_services.jpg',
    'Crops & Produce': 'assets/images/products/grocery_basmati.svg',
    // Property
    'Houses': 'assets/images/products/property_house.jpg',
    'Plots & Land': 'assets/images/categories/cat_property.jpg',
    'Apartments & Flats': 'assets/images/products/property_house.jpg',
    'Property for Rent': 'assets/images/banners/banner_furniture.jpg',
    'Shops & Offices': 'assets/images/categories/cat_property.jpg',
    'Portions & Rooms': 'assets/images/banners/banner_furniture.jpg',
    // Jobs
    'Security Guard': 'assets/images/categories/cat_jobs.png',
    'Waiter': 'assets/images/categories/cat_jobs.png',
    'Cook / Chef': 'assets/images/products/sub_kitchen.jpg',
    'Helper': 'assets/images/categories/cat_services.jpg',
    'Driver': 'assets/images/products/car_alto.jpg',
    'Delivery Rider': 'assets/images/onboarding_bike.jpg',
    'Office Boy': 'assets/images/categories/cat_jobs.png',
    'Cleaner': 'assets/images/categories/cat_services.jpg',
    'Sales & Marketing': 'assets/images/categories/cat_jobs.png',
    'IT & Software': 'assets/images/products/electronics_laptop.svg',
    'Teaching & Education': 'assets/images/categories/cat_books_sports.jpg',
    'Drivers & Delivery': 'assets/images/products/car_alto.jpg',
    'Other Jobs': 'assets/images/categories/cat_jobs.png',
    // Services
    'Home Repair & Plumbing': 'assets/images/categories/cat_services.jpg',
    'Electrician & AC': 'assets/images/categories/cat_electronics.jpg',
    'Transport & Shifting': 'assets/images/categories/cat_vehicles.jpg',
    'Tuition & Training': 'assets/images/categories/cat_books_sports.jpg',
    'Other Services': 'assets/images/categories/cat_services.jpg',
    // Animals
    'Livestock (Cattle & Goats)': 'assets/images/categories/cat_animals.png',
    'Poultry & Birds': 'assets/images/categories/cat_animals.png',
    'Pets & Cats/Dogs': 'assets/images/categories/cat_animals.png',
    'Animal Feed & Accessories': 'assets/images/categories/cat_grocery.jpg',
    // Books & Sports
    'Books & Magazines': 'assets/images/categories/cat_books_sports.jpg',
    'Gym & Fitness': 'assets/images/products/sub_gym_fitness.jpg',
    'Cricket & Sports Gear': 'assets/images/categories/cat_books_sports.jpg',
    'Musical Instruments': 'assets/images/products/sub_tv_audio.jpg',
    // Fashion & Beauty
    'Shoes & Sneakers': 'assets/images/products/shoes_sneakers.jpg',
    'Watches & Jewelry': 'assets/images/products/sub_watch_jewelry.jpg',
    'Makeup & Skincare': 'assets/images/products/sub_makeup.jpg',
    // Business, Industrial & Agriculture
    'Business for Sale': 'assets/images/categories/cat_jobs.png',
    'Industrial Machinery': 'assets/images/categories/cat_services.jpg',
    'Food & Grocery': 'assets/images/products/grocery_basmati.svg',
    // Kids
    'Toys & Games': 'assets/images/categories/cat_kids.jpg',
    'Prams & Walkers': 'assets/images/categories/cat_kids.jpg',
    'Kids Furniture': 'assets/images/categories/cat_furniture.png',
    'Kids Bikes & Cycles': 'assets/images/onboarding_bike.jpg',
    // Other
    'General Items': 'assets/images/categories/cat_other.jpg',
    'Collectibles': 'assets/images/categories/cat_other.jpg',
    'Miscellaneous': 'assets/images/categories/cat_other.jpg',
  };

  static List<SubcategoryVisualItem> visualSubcategoriesFor(String category) {
    final parent = metaFor(category);
    return subcategoriesFor(category)
        .map(
          (sub) => SubcategoryVisualItem(
            name: sub,
            imagePath: sub == 'Other'
                ? 'assets/images/categories/cat_other.jpg'
                : (subcategoryImageMap[sub] ?? parent.imagePath),
            icon: sub == 'Other' ? Icons.more_horiz : parent.icon,
          ),
        )
        .toList();
  }
}
