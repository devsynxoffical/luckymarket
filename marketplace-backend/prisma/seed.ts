import { PrismaClient, RoleName } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

interface SeedCategory {
  name: string;
  slug: string;
  iconName: string;
  subcategories: { name: string; slug: string; iconName: string }[];
}

const CATEGORIES: SeedCategory[] = [
  {
    name: 'Mobiles and Tablets',
    slug: 'mobiles-and-tablets',
    iconName: 'smartphone',
    subcategories: [
      { name: 'Mobile Phones', slug: 'mobile-phones', iconName: 'smartphone' },
      { name: 'Tablets', slug: 'tablets', iconName: 'tablet' },
      { name: 'Accessories', slug: 'mobile-accessories', iconName: 'headphones' },
    ],
  },
  {
    name: 'Electronics and Home Appliances',
    slug: 'electronics-and-home-appliances',
    iconName: 'devices',
    subcategories: [
      { name: 'Computers & Laptops', slug: 'computers-and-laptops', iconName: 'laptop' },
      { name: 'TVs & Audio', slug: 'tvs-and-audio', iconName: 'tv' },
      { name: 'Home Appliances', slug: 'home-appliances', iconName: 'kitchen' },
    ],
  },
  {
    name: 'Vehicles',
    slug: 'vehicles',
    iconName: 'directions_car',
    subcategories: [
      { name: 'Cars', slug: 'cars', iconName: 'directions_car' },
      { name: 'Motorcycles', slug: 'motorcycles', iconName: 'two_wheeler' },
      { name: 'Tractors & Trailers', slug: 'tractors-and-trailers', iconName: 'agriculture' },
      { name: 'Spare Parts', slug: 'spare-parts', iconName: 'build' },
    ],
  },
  {
    name: 'Property for Sale',
    slug: 'property-for-sale',
    iconName: 'home_work',
    subcategories: [
      { name: 'Houses', slug: 'houses-for-sale', iconName: 'home' },
      { name: 'Plots & Land', slug: 'plots-and-land', iconName: 'landscape' },
      { name: 'Commercial', slug: 'commercial-for-sale', iconName: 'store' },
    ],
  },
  {
    name: 'Property for Rent',
    slug: 'property-for-rent',
    iconName: 'apartment',
    subcategories: [
      { name: 'Houses for Rent', slug: 'houses-for-rent', iconName: 'home' },
      { name: 'Portions & Rooms', slug: 'portions-and-rooms', iconName: 'meeting_room' },
      { name: 'Shops & Offices', slug: 'shops-and-offices', iconName: 'business' },
    ],
  },
  {
    name: 'Furniture and Home Decor',
    slug: 'furniture-and-home-decor',
    iconName: 'chair',
    subcategories: [
      { name: 'Sofa & Chairs', slug: 'sofa-and-chairs', iconName: 'chair' },
      { name: 'Beds & Wardrobes', slug: 'beds-and-wardrobes', iconName: 'bed' },
      { name: 'Home Decor', slug: 'home-decor', iconName: 'light' },
    ],
  },
  {
    name: 'Fashion and Beauty',
    slug: 'fashion-and-beauty',
    iconName: 'checkroom',
    subcategories: [
      { name: 'Clothing', slug: 'clothing', iconName: 'checkroom' },
      { name: 'Footwear & Shoes', slug: 'footwear-and-shoes', iconName: 'hiking' },
      { name: 'Watches & Jewelry', slug: 'watches-and-jewelry', iconName: 'watch' },
    ],
  },
  {
    name: 'Sports and Hobbies',
    slug: 'sports-and-hobbies',
    iconName: 'sports_cricket',
    subcategories: [
      { name: 'Sports Equipment', slug: 'sports-equipment', iconName: 'sports_cricket' },
      { name: 'Gym & Fitness', slug: 'gym-and-fitness', iconName: 'fitness_center' },
    ],
  },
  {
    name: 'Books and Education',
    slug: 'books-and-education',
    iconName: 'menu_book',
    subcategories: [
      { name: 'Books & Magazines', slug: 'books-and-magazines', iconName: 'menu_book' },
      { name: 'Tuition & Courses', slug: 'tuition-and-courses', iconName: 'school' },
    ],
  },
  {
    name: 'Jobs',
    slug: 'jobs',
    iconName: 'work',
    subcategories: [
      { name: 'Full Time', slug: 'full-time-jobs', iconName: 'work' },
      { name: 'Part Time & Freelance', slug: 'part-time-jobs', iconName: 'schedule' },
    ],
  },
  {
    name: 'Services',
    slug: 'services',
    iconName: 'handyman',
    subcategories: [
      { name: 'Home Repair & Maintenance', slug: 'home-repair', iconName: 'handyman' },
      { name: 'Drivers & Delivery', slug: 'drivers-and-delivery', iconName: 'local_shipping' },
    ],
  },
  {
    name: 'Animals',
    slug: 'animals',
    iconName: 'pets',
    subcategories: [
      { name: 'Livestock & Cattle', slug: 'livestock-and-cattle', iconName: 'pets' },
      { name: 'Birds & Pets', slug: 'birds-and-pets', iconName: 'cruelty_free' },
    ],
  },
  {
    name: 'Business and Industrial Equipment',
    slug: 'business-and-industrial-equipment',
    iconName: 'factory',
    subcategories: [
      { name: 'Machinery & Tools', slug: 'machinery-and-tools', iconName: 'precision_manufacturing' },
      { name: 'Grocery & Wholesale', slug: 'grocery-and-wholesale', iconName: 'local_grocery_store' },
    ],
  },
];

const LOCATIONS = [
  { province: 'KPK', district: 'Lakki Marwat', city: 'Lakki Marwat', area: 'Lakki City', latitude: 32.6079, longitude: 70.9114 },
  { province: 'KPK', district: 'Lakki Marwat', city: 'Lakki Marwat', area: 'Serai Naurang', latitude: 32.8256, longitude: 70.7819 },
  { province: 'KPK', district: 'Lakki Marwat', city: 'Lakki Marwat', area: 'Tajazai', latitude: 32.6584, longitude: 70.8712 },
  { province: 'KPK', district: 'Peshawar', city: 'Peshawar', area: 'Hayatabad', latitude: 33.9985, longitude: 71.4488 },
  { province: 'KPK', district: 'Peshawar', city: 'Peshawar', area: 'University Road', latitude: 34.008, longitude: 71.5785 },
  { province: 'KPK', district: 'Bannu', city: 'Bannu', area: 'Bannu City', latitude: 32.9889, longitude: 70.6056 },
  { province: 'KPK', district: 'Mardan', city: 'Mardan', area: 'Mardan City', latitude: 34.1986, longitude: 72.0404 },
  { province: 'Punjab', district: 'Lahore', city: 'Lahore', area: 'Gulberg III', latitude: 31.5204, longitude: 74.3587 },
  { province: 'Punjab', district: 'Lahore', city: 'Lahore', area: 'DHA Defence', latitude: 31.4715, longitude: 74.4088 },
  { province: 'Punjab', district: 'Rawalpindi', city: 'Rawalpindi', area: 'Saddar', latitude: 33.5973, longitude: 73.0479 },
  { province: 'Punjab', district: 'Faisalabad', city: 'Faisalabad', area: 'D Ground', latitude: 31.418, longitude: 73.0791 },
  { province: 'Punjab', district: 'Multan', city: 'Multan', area: 'Cantt', latitude: 30.1978, longitude: 71.4494 },
  { province: 'Sindh', district: 'Karachi', city: 'Karachi', area: 'Gulshan-e-Iqbal', latitude: 24.9204, longitude: 67.0822 },
  { province: 'Sindh', district: 'Karachi', city: 'Karachi', area: 'DHA Defence', latitude: 24.8047, longitude: 67.0644 },
  { province: 'Sindh', district: 'Hyderabad', city: 'Hyderabad', area: 'Latifabad', latitude: 25.3712, longitude: 68.3524 },
  { province: 'Balochistan', district: 'Quetta', city: 'Quetta', area: 'Jinnah Town', latitude: 30.1798, longitude: 66.975 },
  { province: 'Islamabad', district: 'Islamabad', city: 'Islamabad', area: 'F-7', latitude: 33.7215, longitude: 73.0561 },
  { province: 'Gilgit-Baltistan', district: 'Gilgit', city: 'Gilgit', area: 'Jutial', latitude: 35.9208, longitude: 74.308 },
  { province: 'AJK', district: 'Muzaffarabad', city: 'Muzaffarabad', area: 'Chattar', latitude: 34.37, longitude: 73.4711 },
];

async function main() {
  // 1. Roles
  const roleNames: RoleName[] = [
    RoleName.USER,
    RoleName.MODERATOR,
    RoleName.ADMIN,
    RoleName.SUPER_ADMIN,
  ];
  for (const name of roleNames) {
    await prisma.role.upsert({
      where: { name },
      update: {},
      create: { name, description: `${name} role` },
    });
  }

  // 2. Categories & Subcategories
  for (let i = 0; i < CATEGORIES.length; i++) {
    const cat = CATEGORIES[i];
    const parent = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, iconName: cat.iconName, sortOrder: i },
      create: {
        name: cat.name,
        slug: cat.slug,
        iconName: cat.iconName,
        sortOrder: i,
        isActive: true,
      },
    });
    for (let j = 0; j < cat.subcategories.length; j++) {
      const sub = cat.subcategories[j];
      await prisma.category.upsert({
        where: { slug: sub.slug },
        update: {
          name: sub.name,
          iconName: sub.iconName,
          parentId: parent.id,
          sortOrder: j,
        },
        create: {
          name: sub.name,
          slug: sub.slug,
          iconName: sub.iconName,
          parentId: parent.id,
          sortOrder: j,
          isActive: true,
        },
      });
    }
  }

  // 3. Locations
  for (const loc of LOCATIONS) {
    await prisma.location.upsert({
      where: {
        province_district_area: {
          province: loc.province,
          district: loc.district,
          area: loc.area,
        },
      },
      update: {
        city: loc.city,
        latitude: loc.latitude,
        longitude: loc.longitude,
      },
      create: loc,
    });
  }

  // 4. Packages & Default App Settings
  await prisma.package.upsert({
    where: { name: 'Standard Listing' },
    update: {},
    create: {
      name: 'Standard Listing',
      description: 'Single listing for 30 days',
      price: '50.00',
      durationDays: 30,
      maxListings: 1,
      isFeatured: false,
    },
  });

  await prisma.package.upsert({
    where: { name: '7 Days Featured' },
    update: { price: '70.00', durationDays: 7, isFeatured: true, isActive: true },
    create: {
      name: '7 Days Featured',
      description: 'Featured listing badge for 7 days',
      price: '70.00',
      durationDays: 7,
      maxListings: 1,
      isFeatured: true,
    },
  });

  await prisma.package.upsert({
    where: { name: '15 Days Featured' },
    update: { price: '150.00', durationDays: 15, isFeatured: true, isActive: true },
    create: {
      name: '15 Days Featured',
      description: 'Featured listing badge for 15 days',
      price: '150.00',
      durationDays: 15,
      maxListings: 1,
      isFeatured: true,
    },
  });

  await prisma.package.upsert({
    where: { name: '30 Days Featured' },
    update: { price: '300.00', durationDays: 30, isFeatured: true, isActive: true },
    create: {
      name: '30 Days Featured',
      description: 'Featured listing badge for 30 days',
      price: '300.00',
      durationDays: 30,
      maxListings: 1,
      isFeatured: true,
    },
  });

  await prisma.appSetting.upsert({
    where: { key: 'listing_moderation' },
    update: {},
    create: {
      key: 'listing_moderation',
      value: { autoApprove: false, freePostLimit: 5, postFeePkr: 50 },
      description: 'Controls listing approval mode and posting limits',
    },
  });

  await prisma.appSetting.upsert({
    where: { key: 'owner_support' },
    update: {},
    create: {
      key: 'owner_support',
      value: {
        whatsappNumber: '+92 345 2652908',
        callNumber: '+92 345 2652908',
        supportEmail: 'support@lakkimarket.pk',
        shareBaseUrl: 'https://lakkimarket.pk',
        facebookUrl: 'https://www.facebook.com/share/1Gce5XorGq/',
        whatsappChannelUrl: 'https://whatsapp.com/channel/0029VbDnz4k8vd1VWu5CCU0R',
        youtubeUrl: 'https://youtube.com/@lakkimarket?si=Xwnsn5otNVBjmU7H',
        tiktokUrl: 'https://www.tiktok.com/@lakkimarket?_r=1&_t=ZS-93Fn0eTCaQ',
      },
      description: 'Official owner support and social links',
    },
  });

  await prisma.appSetting.upsert({
    where: { key: 'payment_config' },
    update: {},
    create: {
      key: 'payment_config',
      value: {
        adminWhatsapp: '+92 345 2652908',
        easyPaisaNumber: '03452652908',
        raastId: '03452652908',
        accountHolderName: 'Guldar Shah',
        instructionsEn: 'Transfer the fee via EasyPaisa/Raast and upload your Transaction ID or screenshot.',
        instructionsUr: 'ایزی پیسہ یا راست کے ذریعے فیس منتقل کریں اور ٹرانزیکشن آئی ڈی یا اسکرین شاٹ اپ لوڈ کریں۔',
      },
      description: 'Manual payment accounts and instructions shown in app',
    },
  });

  await prisma.appSetting.upsert({
    where: { key: 'monetization_config' },
    update: {},
    create: {
      key: 'monetization_config',
      value: {
        freeAdsQuota: 5,
        paidAdFeePkr: 50,
        shopSubscriptionFeePkr: 300,
        shopSubscriptionDurationDays: 30,
        freeShopProductsLimit: 5,
        shopDailyPostLimit: 10,
        referralBonusAds: 1,
        referralEnabled: true,
        requireShopPaymentOnApply: false,
      },
      description: 'Dynamic pricing, quotas, shop limits, and referral rewards',
    },
  });

  await prisma.appSetting.upsert({
    where: { key: 'media_config' },
    update: {},
    create: {
      key: 'media_config',
      value: {
        maxImagesPerPost: 15,
        maxVideoDurationSeconds: 120,
        maxImageSizeMb: 5,
        maxVideoSizeMb: 50,
        watermarkEnabled: true,
        watermarkOpacity: 0.1,
      },
      description: 'Media upload limits and watermark configuration',
    },
  });

  await prisma.appSetting.upsert({
    where: { key: 'app_control' },
    update: {},
    create: {
      key: 'app_control',
      value: {
        maintenanceMode: false,
        maintenanceMessage: 'Lakki Market is undergoing scheduled maintenance. Please check back shortly.',
        minAppVersion: '1.0.0',
        guestBrowsingEnabled: true,
        videoUploadsEnabled: true,
        announcementsEnabled: true,
        translationEnabled: true,
      },
      description: 'App-wide maintenance mode, force update, and feature flags',
    },
  });

  // 5. Controlled SUPER_ADMIN bootstrap (only when explicitly configured via env)
  const superAdminUid = process.env.SEED_SUPER_ADMIN_UID?.trim();
  const superAdminEmail = process.env.SEED_SUPER_ADMIN_EMAIL?.trim();
  if (superAdminUid && superAdminEmail) {
    const adminUser = await prisma.user.upsert({
      where: { firebaseUid: superAdminUid },
      update: { email: superAdminEmail, isVerified: true },
      create: {
        firebaseUid: superAdminUid,
        name: 'Lakki Market Super Admin',
        email: superAdminEmail,
        isVerified: true,
      },
    });
    const superRole = await prisma.role.findUnique({
      where: { name: RoleName.SUPER_ADMIN },
    });
    if (superRole) {
      await prisma.userRole.upsert({
        where: {
          userId_roleId: { userId: adminUser.id, roleId: superRole.id },
        },
        update: {},
        create: { userId: adminUser.id, roleId: superRole.id },
      });
    }
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
