/// OLX-style Category -> Subcategory mapping used during listing creation.
abstract final class MarketplaceCategories {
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

  static List<String> get categories => subcategoriesByCategory.keys.toList();

  static List<String> subcategoriesFor(String category) =>
      subcategoriesByCategory[category] ?? const ['General'];
}
