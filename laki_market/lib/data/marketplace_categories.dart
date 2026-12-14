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
      name: 'Motorcycles',
      imagePath: 'assets/images/categories/cat_motorcycles.jpg',
      icon: Icons.two_wheeler,
      enHint:
          'Mention bike model, year, engine condition, mileage and documents.',
      urHint:
          'موٹر سائیکل کا ماڈل، سال، انجن کی حالت، مائلیج اور کاغذات کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Property',
      imagePath: 'assets/images/categories/cat_property.jpg',
      icon: Icons.home_work_outlined,
      enHint:
          'Mention marla/sq ft size, rooms, location, utilities and registry.',
      urHint:
          'مرلہ یا رقبہ، کمرے، لوکیشن، بجلی گیس اور رجسٹری کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Electronics',
      imagePath: 'assets/images/categories/cat_electronics.jpg',
      icon: Icons.devices_other,
      enHint: 'Mention brand, model, specifications and condition.',
      urHint: 'برانڈ، ماڈل، خصوصیات اور حالت کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Shoes',
      imagePath: 'assets/images/categories/cat_shoes.jpg',
      icon: Icons.hiking,
      enHint: 'Mention brand, size, color, material and condition.',
      urHint: 'برانڈ، سائز، رنگ، مٹیریل اور حالت کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Clothing',
      imagePath: 'assets/images/categories/cat_clothing.jpg',
      icon: Icons.checkroom,
      enHint: 'Mention fabric, size, brand, stitched/unstitched and condition.',
      urHint: 'کپڑا، سائز، برانڈ، سلائی اور حالت کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Furniture',
      imagePath: 'assets/images/categories/cat_furniture.png',
      icon: Icons.chair_outlined,
      enHint: 'Mention wood/material, dimensions, seating and condition.',
      urHint: 'لکڑی یا مٹیریل، سائز، سیٹنگ اور حالت کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Grocery',
      imagePath: 'assets/images/categories/cat_grocery.jpg',
      icon: Icons.shopping_basket_outlined,
      enHint: 'Mention weight/quantity, brand, quality and expiry details.',
      urHint: 'وزن یا مقدار، برانڈ، کوالٹی اور تاریخِ معیاد کی تفصیل لکھیں۔',
    ),
    CategoryVisualItem(
      name: 'Agriculture',
      imagePath: 'assets/images/categories/cat_agriculture.jpg',
      icon: Icons.agriculture,
      enHint: 'Mention machinery/crop type, model year, hours used and condition.',
      urHint: 'مشینری یا فصل کی قسم، ماڈل، استعمال اور حالت کی تفصیل لکھیں۔',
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
      name: 'Books & Sports',
      imagePath: 'assets/images/categories/cat_books_sports.jpg',
      icon: Icons.menu_book_outlined,
      enHint: 'Mention title/brand, edition or size, and overall condition.',
      urHint: 'کتاب یا سامان کا نام، ایڈیشن یا سائز اور حالت کی تفصیل لکھیں۔',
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
    'Motorcycles': [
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
    'Electronics': [
      'Laptops & Computers',
      'TV, Video & Audio',
      'AC & Coolers',
      'Fridges & Freezers',
      'Kitchen Appliances',
      'Solar & Inverters',
    ],
    'Shoes': [
      'Men Shoes',
      'Women Shoes',
      'Sports & Sneakers',
      'Sandals & Chappal',
    ],
    'Clothing': [
      'Men Clothing',
      'Women Clothing',
      'Kids Clothing',
      'Shalwar Kameez & Traditional',
    ],
    'Grocery': [
      'Grains & Rice',
      'Cooking Oil & Ghee',
      'Dry Fruits',
      'Organic & Farm Fresh',
    ],
    'Furniture': [
      'Sofa & Chairs',
      'Beds & Wardrobes',
      'Tables & Dining',
      'Home Decor',
    ],
    'Agriculture': [
      'Seeds & Fertilizers',
      'Farm Machinery',
      'Irrigation & Tools',
      'Crops & Produce',
    ],
    'Property': [
      'Houses',
      'Plots & Land',
      'Apartments & Flats',
      'Shops & Offices',
      'Portions & Rooms',
    ],
    'Jobs': [
      'Sales & Marketing',
      'IT & Software',
      'Teaching & Education',
      'Drivers & Delivery',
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
    'Books & Sports': [
      'Books & Magazines',
      'Gym & Fitness',
      'Cricket & Sports Gear',
      'Musical Instruments',
    ],
    'Other': [
      'General Items',
      'Collectibles',
      'Miscellaneous',
    ],
  };

  static CategoryVisualItem metaFor(String category) {
    return visualCategories.firstWhere(
      (c) => c.name == category,
      orElse: () => visualCategories.last,
    );
  }

  static List<String> subcategoriesFor(String category) {
    final list = subcategoriesByCategory[category] ?? const ['General Items'];
    return list.contains('Other') ? list : [...list, 'Other'];
  }

  static List<SubcategoryVisualItem> visualSubcategoriesFor(String category) {
    final parent = metaFor(category);
    return subcategoriesFor(category)
        .map(
          (sub) => SubcategoryVisualItem(
            name: sub,
            imagePath: parent.imagePath,
            icon: sub == 'Other' ? Icons.more_horiz : parent.icon,
          ),
        )
        .toList();
  }
}
