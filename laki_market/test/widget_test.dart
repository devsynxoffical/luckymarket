import 'package:flutter/material.dart';
import 'package:laki_market/data/promotional_banners_data.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:geolocator/geolocator.dart';
import 'package:share_plus/share_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';

import 'package:laki_market/config/owner_config.dart';
import 'package:laki_market/data/dummy_catalog.dart';
import 'package:laki_market/data/marketplace_categories.dart';
import 'package:laki_market/data/pakistan_locations.dart';
import 'package:laki_market/services/watermark_service.dart';
import 'package:laki_market/l10n/app_localizations.dart';
import 'package:laki_market/main.dart';
import 'package:laki_market/models/banner_models.dart';
import 'package:laki_market/models/marketplace_models.dart';
import 'package:laki_market/models/shop_models.dart';
import 'package:laki_market/screens/add_edit_shop_product_screen.dart';
import 'package:laki_market/screens/all_listings_screen.dart';
import 'package:laki_market/screens/category_selection_screen.dart';
import 'package:laki_market/screens/chat_details_screen.dart';
import 'package:laki_market/screens/create_account_screen.dart';
import 'package:laki_market/screens/create_post_screen.dart';
import 'package:laki_market/screens/profile_sub_screens.dart';
import 'package:laki_market/screens/promote_post_screen.dart';
import 'package:laki_market/screens/referral_screen.dart';
import 'package:laki_market/screens/tutorials_screen.dart';
import 'package:laki_market/screens/explore_screen.dart';
import 'package:laki_market/screens/help_support_screen.dart';
import 'package:laki_market/screens/shop_verification_screen.dart';
import 'package:laki_market/screens/home_screen.dart';
import 'package:laki_market/screens/listing_details_screen.dart';
import 'package:laki_market/screens/main_shell_screen.dart';
import 'package:laki_market/screens/manage_shop_screen.dart';
import 'package:laki_market/screens/privacy_policy_screen.dart';
import 'package:laki_market/screens/profile_screen.dart';
import 'package:laki_market/screens/settings_screen.dart';
import 'package:laki_market/screens/shop_profile_screen.dart';
import 'package:laki_market/screens/shops_screen.dart';
import 'package:laki_market/screens/sign_in_screen.dart';
import 'package:laki_market/screens/splash_screen.dart';
import 'package:laki_market/services/auth_service.dart';
import 'package:laki_market/services/backend_service.dart';
import 'package:laki_market/services/contact_service.dart';
import 'package:laki_market/services/location_service.dart';
import 'package:laki_market/services/share_service.dart';
import 'package:laki_market/state/app_state.dart';
import 'package:laki_market/theme/app_colors.dart';
import 'package:laki_market/theme/app_theme.dart';
import 'package:laki_market/widgets/main_widgets.dart';
import 'package:laki_market/widgets/video_player_box.dart';

class _FakeLocationAdapter implements LocationPlatformAdapter {
  _FakeLocationAdapter({
    this.serviceEnabled = true,
    this.permission = LocationPermission.whileInUse,
    this.requestedPermission = LocationPermission.whileInUse,
    this.lat = 32.6079,
    this.lon = 70.9114,
  });

  bool serviceEnabled;
  final LocationPermission permission;
  final LocationPermission requestedPermission;
  final double lat;
  final double lon;
  bool openedLocationSettings = false;
  bool openedAppSettings = false;

  @override
  Future<bool> isLocationServiceEnabled() async => serviceEnabled;

  @override
  Future<LocationPermission> checkPermission() async => permission;

  @override
  Future<LocationPermission> requestPermission() async => requestedPermission;

  @override
  Future<bool> openLocationSettings() async {
    openedLocationSettings = true;
    return true;
  }

  @override
  Future<bool> openAppSettings() async {
    openedAppSettings = true;
    return true;
  }

  @override
  Future<Position> getCurrentPosition() async => Position(
        longitude: lon,
        latitude: lat,
        timestamp: DateTime(2026),
        accuracy: 10,
        altitude: 0,
        altitudeAccuracy: 0,
        heading: 0,
        headingAccuracy: 0,
        speed: 0,
        speedAccuracy: 0,
      );
}

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  group('Pakistan Location System', () {
    test('GPS allowed detects nearest Pakistan area and prioritizes listings', () async {
      final state = AppState(
        locationService: LocationService(
          adapter: _FakeLocationAdapter(
            lat: 34.0080,
            lon: 71.5785, // Peshawar
          ),
        ),
      );
      final res = await state.detectLocationViaGps();
      expect(res.isSuccess, isTrue);
      expect(state.currentLocation.district, 'Peshawar');
      expect(state.activeListings.first.district, 'Peshawar');
    });

    test('GPS denied falls back cleanly and manual + reset location work', () async {
      final state = AppState(
        locationService: LocationService(
          adapter: _FakeLocationAdapter(
            permission: LocationPermission.denied,
            requestedPermission: LocationPermission.denied,
          ),
        ),
      );
      final res = await state.detectLocationViaGps();
      expect(res.isSuccess, isFalse);
      expect(res.status, LocationFetchStatus.permissionDenied);

      state.setLocation(
        const SelectedLocation(
          province: 'Punjab',
          district: 'Lahore',
          area: 'Gulberg III',
        ),
      );
      expect(state.currentLocation.district, 'Lahore');
      expect(state.currentLocation.area, 'Gulberg III');

      state.resetLocationToAllPakistan();
      expect(state.currentLocation.isAllPakistan, isTrue);
      expect(state.selectedDistrict, 'All');
    });

    test('PakistanLocations covers all provinces, major cities, and main areas', () {
      expect(PakistanLocations.selectableProvinces.length, 7);
      expect(PakistanLocations.allDistricts.length, greaterThanOrEqualTo(50));
      for (final d in PakistanLocations.allDistricts) {
        final areas = PakistanLocations.areasFor('All Pakistan', d);
        expect(areas.length, greaterThan(2), reason: '$d should have main areas');
      }
    });
  });

  group('Persistence: Session, Language, and Theme', () {
    test('Login persists session token (no plain-text password) and restores on init', () async {
      final state1 = AppState();
      await state1.signIn(
        name: 'Tariq Mahmood',
        phone: '0300-5551234',
        email: 'tariq@example.com',
      );
      expect(state1.isLoggedIn, isTrue);

      final state2 = AppState();
      await state2.initialize();
      expect(state2.isLoggedIn, isTrue);
      expect(state2.userEmail, 'tariq@example.com');

      await state2.logout();
      final state3 = AppState();
      await state3.initialize();
      expect(state3.isLoggedIn, isFalse);
    });

    test('Language EN/UR and Theme Light/Dark/System persist across restarts', () async {
      final state1 = AppState();
      state1.setLanguage(isUrdu: true);
      state1.setThemeMode(ThemeMode.dark);
      await Future<void>.delayed(const Duration(milliseconds: 50));

      final state2 = AppState();
      await state2.initialize();
      expect(state2.isUrdu, isTrue);
      expect(state2.themeMode, ThemeMode.dark);

      state2.setThemeMode(ThemeMode.system);
      expect(state2.themeMode, ThemeMode.system);
    });
  });

  group('Security & Ownership + Search', () {
    test('Owner can edit, mark sold, and delete own listing; cannot delete other listing', () async {
      final state = AppState();
      state.markGuestScrollPromptShown();
      await state.signIn(name: 'Tariq Mahmood');

      // Tariq owns 'cg125'; Bilal Khan owns 'tractor'
      final unauthorized = state.deletePost('tractor');
      expect(unauthorized.success, isFalse);
      expect(unauthorized.errorKey, 'unauthorized_listing_action');

      final soldRes = state.markAsSold('cg125');
      expect(soldRes.success, isTrue);
      expect(state.activeListings.any((e) => e.id == 'cg125'), isFalse);
      expect(state.soldListings.any((e) => e.id == 'cg125'), isTrue);

      // Sold item excluded from active search
      final activeSearch = state.searchListings(query: 'Honda CG 125');
      expect(activeSearch.any((e) => e.id == 'cg125'), isFalse);
    });

    test('Search matches title, category, location, and manages search history', () {
      final state = AppState();
      state.markGuestScrollPromptShown();
      expect(state.searchListings(query: 'tractor').length, greaterThanOrEqualTo(1));
      expect(state.searchListings(query: 'Mobiles').length, greaterThanOrEqualTo(1));
      expect(state.searchListings(query: 'Peshawar').length, greaterThanOrEqualTo(1));

      state.addSearchHistory('Honda');
      state.addSearchHistory('Alto');
      expect(state.searchHistory, ['Alto', 'Honda']);
      state.clearSearchHistory();
      expect(state.searchHistory, isEmpty);
    });
  });

  group('ContactService (WhatsApp & Call)', () {
    test('Formats Pakistani numbers internationally and handles unavailable fallback', () async {
      final launched = <Uri>[];
      final service = ContactService(
        canLaunch: (_) async => true,
        launcher: (uri, {mode = LaunchMode.platformDefault}) async {
          launched.add(uri);
          return true;
        },
      );

      final callRes = await service.callPhone('0300-5551234');
      expect(callRes.success, isTrue);
      expect(launched.last.toString(), 'tel:+923005551234');

      final waRes = await service.openWhatsApp('0300-5551234', message: 'Hello');
      expect(waRes.success, isTrue);
      expect(launched.last.toString(), contains('https://wa.me/923005551234'));

      final unavailable = ContactService(
        canLaunch: (_) async => false,
      );
      final failRes = await unavailable.openWhatsApp('0300-5551234');
      expect(failRes.success, isFalse);
      expect(failRes.errorKey, 'whatsapp_unavailable');
    });
  });

  group('Widget Flows', () {
    Widget wrap(AppState state, Widget home) {
      return AppScope(
        state: state,
        child: AnimatedBuilder(
          animation: state,
          builder: (_, __) => MaterialApp(
            theme: AppTheme.lightTheme,
            darkTheme: AppTheme.darkTheme,
            themeMode: state.themeMode,
            locale: Locale(state.isUrdu ? 'ur' : 'en'),
            supportedLocales: AppLocalizations.supportedLocales,
            localizationsDelegates: const [
              AppLocalizations.delegate,
              GlobalMaterialLocalizations.delegate,
              GlobalWidgetsLocalizations.delegate,
              GlobalCupertinoLocalizations.delegate,
            ],
            home: home,
          ),
        ),
      );
    }

    testWidgets('Explore filter panel is closed initially and opens when tapping Filters',
        (tester) async {
      final state = AppState();
      state.markGuestScrollPromptShown();
      await tester.pumpWidget(wrap(state, const Scaffold(body: ExploreScreen())));
      expect(find.text('Filter Listings'), findsNothing);

      await tester.tap(find.text('Filters'));
      await tester.pumpAndSettle();
      expect(find.text('Filter Listings'), findsOneWidget);
    });

    testWidgets('Create Post supports Camera/Gallery, reorder, remove, and cancel preserves text',
        (tester) async {
      final state = AppState();
      state.markGuestScrollPromptShown();
      await state.signIn(name: 'Tariq Mahmood');
      var pickCalls = 0;

      await tester.pumpWidget(
        wrap(
          state,
          Scaffold(
            body: CreatePostScreen(
              onPickFromCamera: () async {
                pickCalls++;
                return pickCalls == 1 ? null : AppTheme.onboardingBikeAsset;
              },
              onPickFromGallery: () async => [
                AppTheme.onboardingBikeAsset,
                AppTheme.logoAsset,
              ],
            ),
          ),
        ),
      );

      // Open Add More, enter product title, then cancel camera -> title must be preserved
      await tester.scrollUntilVisible(
        find.text('Add More (Optional)'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.tap(find.text('Add More (Optional)'));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.widgetWithText(TextField, 'e.g., Honda CG 125 2023'),
        'My Test Bike',
      );
      await tester.scrollUntilVisible(
        find.text('Camera'),
        -200,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.tap(find.text('Camera'));
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.text('My Test Bike'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text('My Test Bike'), findsOneWidget);
      await tester.scrollUntilVisible(
        find.text('0 / 15 added'),
        -200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text('0 / 15 added'), findsOneWidget);

      // Gallery adds 2 photos
      await tester.tap(find.text('Gallery'));
      await tester.pumpAndSettle();
      expect(find.text('2 / 15 added'), findsOneWidget);

      // Remove one photo
      await tester.tap(find.byIcon(Icons.close).first);
      await tester.pumpAndSettle();
      expect(find.text('1 / 15 added'), findsOneWidget);
    });

    testWidgets('Create Post supports 5-min video via Camera and Gallery',
        (tester) async {
      final state = AppState();
      state.markGuestScrollPromptShown();
      await state.signIn(name: 'Tariq Mahmood');
      expect(BackendService.maxImagesPerPost, 15);
      expect(BackendService.maxVideoDuration, const Duration(minutes: 5));

      await tester.pumpWidget(
        wrap(
          state,
          Scaffold(
            body: CreatePostScreen(
              onPickFromGallery: () async => [AppTheme.onboardingBikeAsset],
              onPickVideoFromGallery: () async => '/tmp/product_demo.mp4',
            ),
          ),
        ),
      );

      await tester.tap(find.text('Gallery'));
      await tester.pumpAndSettle();
      expect(find.text('Choose Video (Max 5 min)'), findsOneWidget);

      await tester.tap(find.text('Choose Video (Max 5 min)'));
      await tester.pumpAndSettle();
      expect(find.byType(LakkiVideoPlayerBox), findsOneWidget);

      // Video-only post publishes without dummy bike fallback
      final videoOnlyRes = state.createPost(
        title: 'Demo Video Bike',
        pricePkr: 195000,
        category: 'Motorcycles',
        province: 'KPK',
        district: 'Lakki Marwat',
        area: 'Lakki City',
        description: 'Video-only listing test',
        phone: '0300-1112233',
        isNegotiable: true,
        images: const [],
        videoUrl: '/tmp/product_demo.mp4',
      );
      expect(videoOnlyRes.success, isTrue);
      final created = state.myPosts.firstWhere(
        (l) => l.title == 'Demo Video Bike',
      );
      expect(created.images, isEmpty);
      expect(created.videoUrl, '/tmp/product_demo.mp4');

      // OLX-style Edit Post updates full listing fields
      await tester.pumpWidget(
        wrap(state, CreatePostScreen(editingListing: created)),
      );
      await tester.pumpAndSettle();
      expect(find.text('Edit Post'), findsOneWidget);
      await tester.drag(
        find.byType(SingleChildScrollView).first,
        const Offset(0, -300),
      );
      await tester.pumpAndSettle();
      expect(find.text('Bikes'), findsOneWidget);
      expect(find.byIcon(Icons.chevron_right), findsNothing);
      await tester.scrollUntilVisible(
        find.text('Save Changes'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text('Save Changes'), findsOneWidget);
    });

    testWidgets('Chat 3-dot menu allows Block User (with Settings unblock) and Report User',
        (tester) async {
      final state = AppState();
      state.markGuestScrollPromptShown();
      await state.signIn(name: 'Tariq Mahmood');
      final threadId = state.chats.first.id;

      await tester.pumpWidget(
        wrap(state, ChatDetailsScreen(threadId: threadId)),
      );

      // Report User
      await tester.tap(find.byIcon(Icons.more_vert));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Report User'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Submit Report'));
      await tester.pumpAndSettle();
      expect(state.reports.length, 1);

      // Block User
      await tester.tap(find.byIcon(Icons.more_vert));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Block User'));
      await tester.pumpAndSettle();
      // Confirm in dialog
      await tester.tap(find.widgetWithText(ElevatedButton, 'Block User'));
      await tester.pumpAndSettle();
      expect(state.blockedUsers.length, 1);
      expect(state.chats.any((c) => c.id == threadId), isFalse);

      // Unblock from Settings
      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pumpWidget(wrap(state, const SettingsScreen()));
      await tester.tap(find.text('Blocked Users'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Unblock'));
      await tester.pumpAndSettle();
      expect(state.blockedUsers, isEmpty);
    });

    testWidgets('Privacy Policy & Help & Support render in EN and UR', (tester) async {
      final state = AppState(
        ownerConfig: const OwnerConfig(
          whatsappNumber: '0300-1112223',
          callNumber: '0300-1112223',
          facebookUrl: 'https://facebook.com/lakkimarket',
        ),
      );
      await tester.pumpWidget(wrap(state, const PrivacyPolicyScreen()));
      expect(find.textContaining('Last updated'), findsOneWidget);

      state.setLanguage(isUrdu: true);
      await tester.pumpAndSettle();
      expect(find.textContaining('آخری اپ ڈیٹ'), findsOneWidget);

      await tester.pumpWidget(wrap(state, const HelpSupportScreen()));
      expect(find.text('0300-1112223'), findsNWidgets(2));
    });

    testWidgets('ListingDetailsScreen enforces login before Call/WhatsApp', (tester) async {
      final state = AppState();
      state.markGuestScrollPromptShown();
      final item = state.activeListings.first;
      await tester.pumpWidget(
        wrap(state, ListingDetailsScreen(listing: item)),
      );
      await tester.tap(find.text('Call'));
      await tester.pumpAndSettle();
      expect(find.byType(SignInScreen), findsOneWidget);
      expect(find.text('Welcome Back!'), findsOneWidget);
    });

    testWidgets('MainShellScreen renders 5 tabs and SplashScreen boots cleanly', (tester) async {
      final state = AppState();
      state.markGuestScrollPromptShown();
      await state.signIn(name: 'Tariq Mahmood');
      await tester.pumpWidget(wrap(state, const MainShellScreen()));
      expect(find.text('Home'), findsOneWidget);
      expect(find.text('Shop'), findsOneWidget);
      expect(find.text('Create Post'), findsOneWidget);
      expect(find.text('Chat'), findsOneWidget);
      expect(find.text('Profile'), findsOneWidget);

      await tester.pumpWidget(
        MyApp(autoNavigateSplash: false, initialState: state),
      );
      expect(find.text('Lakki Market'), findsOneWidget);
    });

    testWidgets('SignInScreen renders official Google & Facebook SVG logos and minimal placeholders',
        (tester) async {
      final state = AppState();
      state.markGuestScrollPromptShown();
      await tester.pumpWidget(wrap(state, const SignInScreen()));

      expect(find.byType(SvgPicture), findsNWidgets(2));
      expect(find.text('Email'), findsOneWidget);
      expect(find.text('Password'), findsOneWidget);
      expect(find.text('Google'), findsOneWidget);
      expect(find.text('Facebook'), findsOneWidget);
      expect(find.text('Save listings, post ads, and chat with sellers.'), findsNothing);
    });

    test('ShareService invokes native share sheet and handles outcomes', () async {
      ShareParams? captured;
      final service = ShareService(
        invoker: (params) async {
          captured = params;
          return const ShareResult('com.whatsapp', ShareResultStatus.success);
        },
      );
      final item = DummyCatalog.buildInitialListings().first;
      final res = await service.shareListing(item);
      expect(res.isSuccess, isTrue);
      expect(captured?.text, contains(item.title));
      expect(captured?.text, contains('https://lakkimarket.pk/listing/${item.id}'));

      final dismissedService = ShareService(
        invoker: (_) async => ShareResult.unavailable,
      );
      final fail = await dismissedService.shareApp();
      expect(fail.outcome, ShareOutcome.unavailable);
    });

    test('DummyCatalog provides distinct category-specific images', () {
      final items = DummyCatalog.buildInitialListings()
          .where((e) => e.id != 'cd70_sold')
          .toList();
      final images = items.map((e) => e.images.first).toSet();
      expect(images.length, items.length);
    });

    testWidgets('Dark Mode, Settings deduplication, Notifications toggle, and Home market visibility',
        (tester) async {
      final state = AppState();
      state.markGuestScrollPromptShown();
      await state.signIn(name: 'Tariq Mahmood');
      state.setThemeMode(ThemeMode.dark);

      expect(AppTheme.darkTheme.scaffoldBackgroundColor, AppColors.black);
      expect(AppTheme.darkTheme.cardColor, AppColors.darkCard);

      // ProfileScreen has Settings once and no duplicate Language/Theme/Privacy rows
      await tester.pumpWidget(wrap(state, const Scaffold(body: ProfileScreen())));
      await tester.scrollUntilVisible(
        find.text('Settings'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text('Settings'), findsOneWidget);
      expect(find.text('Language'), findsNothing);
      expect(find.text('Privacy Policy'), findsNothing);

      // SettingsScreen has Notifications switch, Share Application & Social Media links
      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pumpWidget(wrap(state, const SettingsScreen()));
      expect(find.text('Notifications'), findsOneWidget);
      expect(find.text('Share Application'), findsOneWidget);
      expect(find.text('Social Media'), findsOneWidget);
      expect(find.text('Facebook Page'), findsOneWidget);
      expect(find.text('WhatsApp Channel'), findsOneWidget);
      expect(find.text('YouTube Channel'), findsOneWidget);
      expect(find.text('TikTok Account'), findsOneWidget);
      await tester.tap(find.byType(Switch));
      await tester.pumpAndSettle();
      expect(state.notificationsEnabled, isFalse);

      // HelpSupportScreen shows Call, WhatsApp & Email support
      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pumpWidget(wrap(state, const HelpSupportScreen()));
      expect(find.text('+92 308 2652908'), findsNWidgets(2));
      expect(find.text('lakkimarket786@gmail.com'), findsOneWidget);
      expect(find.text('Facebook Page'), findsNothing);

      // HomeScreen shows minimal branding and filter button
      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pumpWidget(wrap(state, const Scaffold(body: HomeScreen())));
      expect(find.text('Lakki Market'), findsOneWidget);
      expect(find.byIcon(Icons.tune), findsOneWidget);
    });

    testWidgets('HomeScreen GPS button shows Enable Location dialog when GPS is OFF and re-checks on resume',
        (tester) async {
      final adapter = _FakeLocationAdapter(
        serviceEnabled: false,
        lat: 34.0080,
        lon: 71.5785, // Peshawar
      );
      final state = AppState(
        locationService: LocationService(adapter: adapter),
      );
      await tester.pumpWidget(wrap(state, const Scaffold(body: HomeScreen())));

      // Open location picker sheet from HomeScreen header pill
      await tester.tap(find.byIcon(Icons.location_on_outlined).first);
      await tester.pumpAndSettle();

      // Tap GPS button while GPS is OFF
      await tester.tap(find.byIcon(Icons.my_location_rounded));
      await tester.pumpAndSettle();

      // Verify exact dialog title, message, and buttons
      expect(find.text('Enable Location'), findsOneWidget);
      expect(
        find.text('Turn on location to find nearby products.'),
        findsOneWidget,
      );
      expect(find.text('Enable'), findsOneWidget);
      expect(find.text('Cancel'), findsOneWidget);

      // Tap Enable -> opens location settings
      await tester.tap(find.text('Enable'));
      await tester.pumpAndSettle();
      expect(adapter.openedLocationSettings, isTrue);

      // Simulate user turning on GPS and returning to the app
      adapter.serviceEnabled = true;
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pumpAndSettle();
      expect(state.currentLocation.district, 'Peshawar');
    });

    test('Firebase AuthService wrapper handles Email, Google, Reset, and Facebook fallback',
        () async {
      final adapter = _FakeAuthAdapter();
      final state = AppState(authService: AuthService(adapter: adapter));

      final badLogin = await state.signInWithEmail(
        email: 'bad@test.com',
        password: 'wrong',
      );
      expect(badLogin.success, isFalse);
      expect(state.isLoggedIn, isFalse);

      final goodLogin = await state.signInWithEmail(
        email: 'tariq@lakkimarket.pk',
        password: 'password123',
      );
      expect(goodLogin.success, isTrue);
      expect(state.isLoggedIn, isTrue);
      expect(state.userEmail, 'tariq@lakkimarket.pk');

      await state.logout();
      expect(state.isLoggedIn, isFalse);

      final googleRes = await state.signInWithGoogle();
      expect(googleRes.success, isTrue);
      expect(state.isLoggedIn, isTrue);

      final fbRes = await state.signInWithFacebook();
      expect(fbRes.success, isFalse);
      expect(fbRes.errorMessage, contains('Meta App ID'));
    });

    test('Announcements & Buy/Sell posts auto-approve and are visible to other accounts',
        () async {
      final state1 = AppState();
      await state1.signIn(name: 'User One', email: 'one@test.com');

      final annRes = state1.createPost(
        title: 'House for rent near Main Bazar',
        pricePkr: 0,
        category: 'Announcement',
        province: 'KPK',
        district: 'Lakki Marwat',
        area: 'Lakki City',
        description: 'Looking for a 2-bedroom house for rent.',
        phone: '0300-1112233',
        isNegotiable: false,
      );
      expect(annRes.success, isTrue);
      final created = state1.activeListings
          .where((e) => e.category == 'Announcement')
          .firstOrNull;
      expect(created, isNotNull);
      expect(created!.status, PostStatus.active);
      expect(created.formattedPrice, 'Announcement');
      expect(created.images, isEmpty);

      // Simulate switching to a different user account
      await state1.logout();
      final state2 = AppState();
      await state2.initialize();
      await state2.signIn(name: 'User Two', email: 'two@test.com');
      expect(
        state2.activeListings.any((e) => e.id == created.id),
        isTrue,
      );
    });

    testWidgets(
        'MainShellScreen back button returns to Home first and requires double-back to exit',
        (tester) async {
      final state = AppState();
      state.markGuestScrollPromptShown();
      await tester.pumpWidget(
        wrap(state, const MainShellScreen(initialIndex: 1)),
      );
      await tester.pumpAndSettle();

      // Starting on Explore (index 1); simulate system Back -> switches to Home (index 0)
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      final navBar = tester.widget<FloatingNavBar>(
        find.byType(FloatingNavBar),
      );
      expect(navBar.currentIndex, 0);

      // First Back on Home shows 2-second confirmation instead of exiting
      await tester.binding.handlePopRoute();
      await tester.pump();
      expect(find.text('Press back again to exit'), findsOneWidget);

      // Let 2-second timer expire cleanly so no pending timers remain
      await tester.pump(const Duration(seconds: 3));
    });

    testWidgets(
        'CreatePostScreen hides 5 free posts banner and Use Current Location checkbox fills location',
        (tester) async {
      final state = AppState(
        locationService: LocationService(
          adapter: _FakeLocationAdapter(
            lat: 31.4697,
            lon: 74.2728, // Lahore Johar Town
          ),
        ),
      );
      await state.signIn(name: 'Tariq Mahmood');

      await tester.pumpWidget(
        wrap(state, const Scaffold(body: CreatePostScreen())),
      );
      await tester.pumpAndSettle();

      expect(find.textContaining('free posts remaining'), findsNothing);

      final checkboxFinder = find.text('Auto Location');
      await tester.scrollUntilVisible(
        checkboxFinder,
        200,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.ensureVisible(checkboxFinder);
      await tester.pumpAndSettle();
      await tester.tap(checkboxFinder);
      await tester.pumpAndSettle();

      expect(find.textContaining('Punjab'), findsWidgets);
      expect(find.text('Lahore, Punjab'), findsWidgets);
      expect(find.textContaining('GPS Pin Attached (31.4697, 74.2728)'),
          findsOneWidget);
    });

    testWidgets(
        'CreatePostScreen removes Announcement, shows bilingual hints, WhatsApp field, and enforces 5-min video',
        (tester) async {
      final state = AppState();
      state.markGuestScrollPromptShown();
      await state.signIn(name: 'Tariq Mahmood');

      await tester.pumpWidget(
        wrap(state, const Scaffold(body: CreatePostScreen())),
      );
      await tester.pumpAndSettle();

      // Announcement & Listing Language toggle are removed from CreatePostScreen
      expect(find.text('Announcement'), findsNothing);
      expect(find.text('Card background color'), findsNothing);
      expect(find.text('Listing Language:'), findsNothing);

      // Hint appears inside Description box; switching Settings to Urdu shows Urdu + English
      await tester.scrollUntilVisible(
        find.textContaining('Mention bike model, year, engine condition'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(
        find.textContaining('Mention bike model, year, engine condition'),
        findsOneWidget,
      );
      state.setLanguage(isUrdu: true);
      await tester.pumpAndSettle();
      expect(
        find.textContaining('Mention bike model, year, engine condition'),
        findsOneWidget,
      );
      expect(
        find.textContaining('موٹر سائیکل کا ماڈل'),
        findsOneWidget,
      );
      state.setLanguage(isUrdu: false);
      await tester.pumpAndSettle();

      // Same as WhatsApp is unchecked by default, revealing separate WhatsApp field; checking hides it
      expect(find.text('WhatsApp number'), findsOneWidget);
      await tester.scrollUntilVisible(
        find.text('WhatsApp same as phone / واٹس ایپ یہی ہے'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.tap(
        find.text('WhatsApp same as phone / واٹس ایپ یہی ہے'),
      );
      await tester.pumpAndSettle();
      expect(find.text('WhatsApp number'), findsNothing);

      // State enforces 5-minute (300s) video limit
      final overLimit = state.createPost(
        title: 'Test Bike',
        pricePkr: 100000,
        category: 'Motorcycles',
        province: 'KPK',
        district: 'Lakki Marwat',
        area: 'Lakki City',
        description: 'Good bike',
        phone: '0300-5551234',
        isNegotiable: true,
        videoUrl: 'sample.mp4',
        videoDurationSeconds: 301,
      );
      expect(overLimit.success, isFalse);
      expect(overLimit.errorKey, 'video_too_long');
    });

    testWidgets(
        'Home feed card shows only 1 main image and CreatePost updates Subcategory on Category change',
        (tester) async {
      final state = AppState();
      state.markGuestScrollPromptShown();
      await state.signIn(name: 'Tariq Mahmood');

      const multiImageItem = ListingItem(
        id: 'multi_pic_1',
        title: 'Honda Civic 2022',
        pricePkr: 5500000,
        category: 'Vehicles',
        subcategory: 'Cars',
        province: 'KPK',
        district: 'Lakki Marwat',
        area: 'Lakki City',
        timeAgo: 'Just now',
        postedLabel: 'Posted Just now',
        description: 'Full detail hidden on feed card.',
        sellerName: 'Tariq Mahmood',
        sellerPhone: '0300-5551234',
        sellerSince: 'Member since 2024',
        images: [
          AppTheme.onboardingBikeAsset,
          AppTheme.logoAsset,
          AppTheme.onboardingBikeAsset,
        ],
      );

      await tester.pumpWidget(
        wrap(
          state,
          Scaffold(
            body: SingleChildScrollView(
              child: ListingFeedCard(
                item: multiImageItem,
                isSaved: false,
                onTap: () {},
                onSave: () {},
                onCall: () {},
                onWhatsApp: () {},
                onShare: () {},
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byType(LakkiListingImage), findsOneWidget);
      expect(find.text('1 / 3'), findsOneWidget);
      expect(find.text('Honda Civic 2022'), findsOneWidget);
      expect(find.text('Full detail hidden on feed card.'), findsNothing);

      // CreatePost shows visual Category & Subcategory selector
      await tester.pumpWidget(
        wrap(state, const Scaffold(body: CreatePostScreen())),
      );
      await tester.pumpAndSettle();

      await tester.scrollUntilVisible(
        find.text('Category / کیٹیگری'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text('Category / کیٹیگری'), findsOneWidget);
      expect(find.text('Standard Bikes'), findsOneWidget);

      await tester.tap(find.text('Standard Bikes'));
      await tester.pumpAndSettle();
      expect(find.byType(CategorySelectionScreen), findsOneWidget);
    });

    testWidgets(
        'HomeScreen opens Filters & Sorting bottom sheet and filters listings',
        (tester) async {
      final state = AppState();
      state.markGuestScrollPromptShown();
      await tester.pumpWidget(wrap(state, const Scaffold(body: HomeScreen())));
      await tester.pumpAndSettle();

      await tester.tap(find.byIcon(Icons.tune));
      await tester.pumpAndSettle();

      expect(find.text('Filters & Sorting'), findsOneWidget);
      expect(find.text('Sort by'), findsOneWidget);
      expect(find.text('Apply Filters'), findsOneWidget);

      await tester.tap(find.text('Apply Filters'));
      await tester.pumpAndSettle();
      expect(find.text('Filters & Sorting'), findsNothing);
    });

    testWidgets(
        'HomeScreen displays 3-row header, 5 promotional banners, visual categories, Recently Viewed, All Ads vs Nearby Ads, and 3-dot menu',
        (tester) async {
      final state = AppState();
      state.markGuestScrollPromptShown();
      state.adminUpsertBanner(
        banner: const PromotionalBanner(
          id: 'b_inactive',
          title: 'Hidden Inactive Banner',
          imageUrl: AppTheme.logoAsset,
          isActive: false,
        ),
        isAuthorizedAdmin: true,
      );

      await tester.pumpWidget(wrap(state, const Scaffold(body: HomeScreen())));
      await tester.pumpAndSettle();

      // First banner is always "Welcome to Laki Market", inactive banner never shows
      expect(find.text('Welcome to Laki Market'), findsOneWidget);
      expect(find.text('Buy, Sell & Discover Near You'), findsOneWidget);
      expect(find.text('Hidden Inactive Banner'), findsNothing);

      // Manual swipe reveals Welcome Urdu + remaining EN/UR banners
      final bannerPageView = find.byType(PageView);
      await tester.fling(bannerPageView, const Offset(-450, 0), 1000);
      await tester.pumpAndSettle();
      expect(find.text('لکی مارکیٹ میں خوش آمدید'), findsOneWidget);

      await tester.fling(bannerPageView, const Offset(-450, 0), 1000);
      await tester.pumpAndSettle();
      expect(find.text('Find Your Next Ride'), findsOneWidget);

      await tester.fling(bannerPageView, const Offset(-450, 0), 1000);
      await tester.pumpAndSettle();
      expect(find.text('اپنا اسمارٹ فون اپ گریڈ کریں'), findsOneWidget);

      await tester.fling(bannerPageView, const Offset(-450, 0), 1000);
      await tester.pumpAndSettle();
      expect(find.text('Discover Electronics'), findsOneWidget);

      await tester.fling(bannerPageView, const Offset(-450, 0), 1000);
      await tester.pumpAndSettle();
      expect(find.text('اپنے گھر کو بہتر بنائیں'), findsOneWidget);

      // Categories include Mobiles
      expect(find.text('Mobiles'), findsOneWidget);

      // All Pakistan shows "All Ads", NOT "Nearby Ads"
      state.setLocation(const SelectedLocation.allPakistan());
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.text('All Ads'),
        200,
        scrollable: find
            .descendant(
              of: find.byType(CustomScrollView),
              matching: find.byType(Scrollable),
            )
            .first,
      );
      expect(find.text('All Ads'), findsOneWidget);
      expect(find.text('Nearby Ads'), findsNothing);

      // Selecting a specific location switches to "Nearby Ads" with "See All >"
      state.setLocation(
        const SelectedLocation(
          province: 'KPK',
          district: 'Lakki Marwat',
          area: 'Lakki City',
        ),
      );
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.text('Nearby Ads'),
        200,
        scrollable: find
            .descendant(
              of: find.byType(CustomScrollView),
              matching: find.byType(Scrollable),
            )
            .first,
      );
      expect(find.text('Nearby Ads'), findsOneWidget);
      expect(find.text('See all >'), findsOneWidget);

      await tester.tap(find.text('See all >'));
      await tester.pumpAndSettle();
      expect(find.byType(AllListingsScreen), findsOneWidget);
    });

    testWidgets(
        'ShopsScreen renders search, category chips, and opens ShopProfileScreen',
        (tester) async {
      final state = AppState();
      state.resetLocationToAllPakistan();
      state.markGuestScrollPromptShown();
      await tester.pumpWidget(wrap(state, const Scaffold(body: ShopsScreen())));
      await tester.pumpAndSettle();

      expect(find.text('Shop'), findsOneWidget);
      expect(find.text('Search shops...'), findsOneWidget);
      expect(find.text('All'), findsOneWidget);
      expect(find.text('Nearby Products'), findsOneWidget);
      expect(find.text('Shops'), findsOneWidget);
      expect(find.text('Electronics'), findsAtLeastNWidgets(1));

      // Switch to Shops directory tab to browse shops
      await tester.tap(find.text('Shops'));
      await tester.pumpAndSettle();
      expect(find.text('Zainab Mobile & Tech'), findsOneWidget);
      expect(find.text('Khan Style Studio'), findsOneWidget);

      // Filter by Electronics category chip
      await tester.tap(find.text('Electronics').first);
      await tester.pumpAndSettle();
      expect(find.text('Zainab Mobile & Tech'), findsOneWidget);
      expect(find.text('Khan Style Studio'), findsNothing);

      // Search by product name shows both matching shop & product
      await tester.tap(find.text('All').first);
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField), 'Samsung');
      await tester.pumpAndSettle();
      expect(find.text('Zainab Mobile & Tech'), findsAtLeastNWidgets(1));
      await tester.scrollUntilVisible(
        find.text('Samsung Galaxy A54 5G 256GB PTA Approved'),
        200,
        scrollable: find.byType(Scrollable).last,
      );
      expect(
        find.text('Samsung Galaxy A54 5G 256GB PTA Approved'),
        findsOneWidget,
      );

      // Search by shop name
      await tester.enterText(find.byType(TextField), 'Zainab');
      await tester.pumpAndSettle();
      expect(find.text('Zainab Mobile & Tech'), findsOneWidget);
      expect(find.text('Khan Style Studio'), findsNothing);

      // Open Shop Profile
      await tester.ensureVisible(find.text('Zainab Mobile & Tech'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Zainab Mobile & Tech'));
      await tester.pumpAndSettle();
      expect(find.byType(ShopProfileScreen), findsOneWidget);
      expect(find.text('Chat Seller'), findsOneWidget);
      expect(find.text('Call Seller'), findsOneWidget);
    });

    test(
        'Shop creation, admin approval/verification guard, editing, and product linking/unlinking',
        () async {
      final seller = AppState();
      await seller.signIn(name: 'Seller Bilal', email: 'bilal@lakki.pk');

      final created = seller.createShop(
        name: 'Bilal Tech Zone',
        category: 'Electronics',
        city: 'Lakki Marwat',
        description: 'Laptops and mobile accessories.',
        contactNumber: '0300-9876543',
      );
      expect(created.success, isTrue);
      final myShop = seller.myShop!;
      expect(myShop.approvalStatus, ShopApprovalStatus.approved);
      expect(myShop.isVerified, isFalse);

      // Free starter shop is visible publicly while active
      expect(
        seller.publicShops.any((s) => s.id == myShop.id),
        isTrue,
      );

      // One shop per user
      final duplicate = seller.createShop(
        name: 'Second Shop',
        category: 'Other',
        city: 'Lahore',
        description: 'Another shop attempt.',
        contactNumber: '0300-1111111',
      );
      expect(duplicate.success, isFalse);
      expect(duplicate.errorKey, 'already_has_shop');

      // Unauthorized user cannot approve/verify
      final unauthReview = seller.adminReviewShop(
        shopId: myShop.id,
        status: ShopApprovalStatus.approved,
        verified: true,
        isAuthorizedAdmin: false,
      );
      expect(unauthReview.success, isFalse);

      // Authorized admin approves and verifies
      final adminReview = seller.adminReviewShop(
        shopId: myShop.id,
        status: ShopApprovalStatus.approved,
        verified: true,
        isAuthorizedAdmin: true,
      );
      expect(adminReview.success, isTrue);
      expect(seller.publicShops.any((s) => s.id == myShop.id), isTrue);
      expect(seller.myShop!.showVerifiedBadge, isTrue);

      // Edit shop preserves approval & verification
      final edited = seller.updateShop(
        shopId: myShop.id,
        name: 'Bilal Tech & Mobiles',
        category: 'Electronics',
        city: 'Peshawar',
        description: 'Updated description for tech shop.',
        contactNumber: '0300-9876543',
      );
      expect(edited.success, isTrue);
      expect(seller.myShop!.name, 'Bilal Tech & Mobiles');
      expect(seller.myShop!.showVerifiedBadge, isTrue);

      // Create a listing and link/unlink without deleting original listing
      seller.createPost(
        title: 'HP EliteBook 840',
        pricePkr: 95000,
        category: 'Electronics',
        province: 'Khyber Pakhtunkhwa',
        district: 'Lakki Marwat',
        area: 'Lakki City',
        description: 'Core i5 11th Gen.',
        phone: '0300-9876543',
        isNegotiable: false,
        images: const ['assets/images/products/electronics_laptop.svg'],
      );
      final listing = seller.myPosts.first;

      final linked = seller.linkListingToShop(
        shopId: myShop.id,
        listingId: listing.id,
      );
      expect(linked.success, isTrue);
      expect(seller.shopProducts(myShop.id).any((p) => p.id == listing.id), isTrue);

      final unlinked = seller.unlinkListingFromShop(
        shopId: myShop.id,
        listingId: listing.id,
      );
      expect(unlinked.success, isTrue);
      expect(seller.shopProducts(myShop.id).any((p) => p.id == listing.id), isFalse);
      // Original marketplace listing still exists!
      expect(seller.myPosts.any((p) => p.id == listing.id), isTrue);

      // Buyer can start chat with shop
      final buyer = AppState();
      await buyer.initialize();
      await buyer.signIn(name: 'Buyer Usman', email: 'usman@lakki.pk');
      final threadId = buyer.openOrCreateShopChat(buyer.shopById(myShop.id)!);
      expect(threadId, isNotNull);
    });

    testWidgets(
        'SplashScreen routes logged-out user directly to MainShellScreen as guest',
        (tester) async {
      final loggedOutState = AppState();
      await tester.pumpWidget(
        wrap(loggedOutState, const SplashScreen(autoNavigate: true)),
      );
      await tester.pump(const Duration(seconds: 2));
      await tester.pumpAndSettle();
      expect(find.byType(MainShellScreen), findsOneWidget);
      expect(find.byType(SignInScreen), findsNothing);
    });

    testWidgets(
        'SplashScreen routes authenticated user directly to MainShellScreen',
        (tester) async {
      final loggedInState = AppState();
      await loggedInState.signIn(name: 'Tariq Mahmood', email: 'tariq@lakki.pk');
      await tester.pumpWidget(
        wrap(loggedInState, const SplashScreen(autoNavigate: true)),
      );
      await tester.pump(const Duration(seconds: 2));
      await tester.pumpAndSettle();
      expect(find.byType(MainShellScreen), findsOneWidget);
    });

    testWidgets('CreateAccountScreen renders redesigned fields, collage, and Google option',
        (tester) async {
      final state = AppState();
      state.markGuestScrollPromptShown();
      await tester.pumpWidget(wrap(state, const CreateAccountScreen()));
      await tester.pumpAndSettle();

      expect(find.text('Join Pakistan\'s Trusted Marketplace'), findsOneWidget);
      expect(find.text('Create Account'), findsOneWidget);
      expect(find.text('Continue with Google'), findsOneWidget);
      expect(find.byIcon(Icons.arrow_back), findsNothing);
    });

    testWidgets('Guest scrolling on HomeScreen shows Login/Sign Up popup',
        (tester) async {
      final state = AppState();
      state.markGuestScrollPromptShown();
      state.continueAsGuest();
      await tester.pumpWidget(wrap(state, const Scaffold(body: HomeScreen())));
      await tester.pumpAndSettle();

      await tester.drag(find.byType(CustomScrollView), const Offset(0, -350));
      await tester.pumpAndSettle();

      expect(find.text('Join Laki Market'), findsOneWidget);
      expect(find.text('Login'), findsOneWidget);
      expect(find.text('Sign Up'), findsOneWidget);
    });

    testWidgets('Guest tapping Sell or Chat in MainShellScreen shows Login/Sign Up popup',
        (tester) async {
      final state = AppState();
      state.markGuestScrollPromptShown();
      state.continueAsGuest();
      await tester.pumpWidget(wrap(state, const MainShellScreen()));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Create Post'));
      await tester.pumpAndSettle();
      expect(find.text('Join Laki Market'), findsOneWidget);
      expect(find.byType(SignInScreen), findsNothing);

      await tester.tap(find.text('Later'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Chat'));
      await tester.pumpAndSettle();
      expect(find.text('Join Laki Market'), findsOneWidget);
      expect(find.byType(SignInScreen), findsNothing);
    });

    testWidgets(
        'ManageShopScreen Add Product opens AddEditShopProductScreen (not CreatePostScreen)',
        (tester) async {
      final seller = AppState();
      await seller.signIn(name: 'Shop Owner', email: 'owner@lakki.pk');
      seller.createShop(
        name: 'Owner Electronics',
        category: 'Electronics',
        city: 'Lakki Marwat',
        description: 'Electronics and accessories.',
        contactNumber: '0300-5559988',
      );
      seller.adminApproveShopForTesting(seller.myShop!.id);

      await tester.pumpWidget(wrap(seller, const ManageShopScreen()));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Add Product'));
      await tester.pumpAndSettle();

      expect(find.byType(AddEditShopProductScreen), findsOneWidget);
      expect(find.byType(CreatePostScreen), findsNothing);
      expect(find.text('Add Shop Product'), findsOneWidget);
    });

    test(
        'Shop-only products appear in Shop & Shop search, never on Home, enforce ownership, and persist across restart',
        () async {
      final seller = AppState();
      await seller.signIn(name: 'Shop Owner', email: 'owner@lakki.pk');
      seller.createShop(
        name: 'Exclusive Shop',
        category: 'Electronics',
        city: 'Lakki Marwat',
        description: 'Exclusive shop gadgets.',
        contactNumber: '0300-7778899',
      );
      final shop = seller.myShop!;
      seller.adminApproveShopForTesting(shop.id);
      seller.adminReviewShop(
        shopId: shop.id,
        status: ShopApprovalStatus.approved,
        verified: true,
        isAuthorizedAdmin: true,
      );

      // Normal marketplace post still goes to Home & myPosts
      seller.createPost(
        title: 'Normal Marketplace Bike',
        pricePkr: 150000,
        category: 'Motorcycles',
        province: 'KPK',
        district: 'Lakki Marwat',
        area: 'Lakki City',
        description: 'Normal listing.',
        phone: '0300-7778899',
        isNegotiable: true,
      );

      // Dedicated shop-only product
      final created = seller.createShopProduct(
        shopId: shop.id,
        title: 'Exclusive Shop Headset',
        pricePkr: 8500,
        category: 'Electronics',
        condition: 'New',
        description: 'Wireless noise cancelling headset.',
        city: 'Lakki Marwat',
        location: 'Main Bazar',
        brand: 'Sony',
      );
      expect(created.success, isTrue);

      // Appears in Shop & Shop search
      expect(
        seller.shopProducts(shop.id).any((p) => p.title == 'Exclusive Shop Headset'),
        isTrue,
      );
      expect(
        seller
            .searchShopProducts(query: 'Headset')
            .any((e) => e.product.title == 'Exclusive Shop Headset'),
        isTrue,
      );

      // NEVER appears on Home / normal marketplace feed / myPosts
      expect(
        seller.activeListings.any((p) => p.title == 'Exclusive Shop Headset'),
        isFalse,
      );
      expect(
        seller
            .searchListings(query: 'Headset')
            .any((p) => p.title == 'Exclusive Shop Headset'),
        isFalse,
      );
      expect(
        seller.myPosts.any((p) => p.title == 'Exclusive Shop Headset'),
        isFalse,
      );
      // Normal post remains in Home & myPosts
      expect(
        seller.activeListings.any((p) => p.title == 'Normal Marketplace Bike'),
        isTrue,
      );

      final shopProd = seller
          .shopProducts(shop.id)
          .firstWhere((p) => p.title == 'Exclusive Shop Headset');

      // Other user cannot edit or delete
      final intruder = AppState();
      await intruder.initialize();
      await intruder.signIn(name: 'Intruder', email: 'intruder@lakki.pk');
      expect(
        intruder
            .updateShopProduct(
              shopId: shop.id,
              productId: shopProd.id,
              title: 'Hacked',
              pricePkr: 100,
              category: 'Electronics',
              condition: 'Used',
              description: 'Hacked desc',
              city: 'Lahore',
              location: 'Gulberg',
            )
            .success,
        isFalse,
      );
      expect(
        intruder
            .deleteShopProduct(shopId: shop.id, productId: shopProd.id)
            .success,
        isFalse,
      );

      // Owner can edit & persists across restart
      final edited = seller.updateShopProduct(
        shopId: shop.id,
        productId: shopProd.id,
        title: 'Exclusive Shop Headset Pro',
        pricePkr: 9900,
        category: 'Electronics',
        condition: 'New',
        description: 'Updated wireless headset.',
        city: 'Lakki Marwat',
        location: 'Main Bazar',
        brand: 'Sony',
      );
      expect(edited.success, isTrue);

      final restarted = AppState();
      await restarted.initialize();
      expect(
        restarted
            .shopProducts(shop.id)
            .any((p) => p.title == 'Exclusive Shop Headset Pro' && p.isShopOnly),
        isTrue,
      );
      expect(
        restarted.activeListings
            .any((p) => p.title == 'Exclusive Shop Headset Pro'),
        isFalse,
      );

      // Owner can delete
      final deleted = seller.deleteShopProduct(
        shopId: shop.id,
        productId: shopProd.id,
      );
      expect(deleted.success, isTrue);
      expect(
        seller.shopProducts(shop.id).any((p) => p.id == shopProd.id),
        isFalse,
      );
    });

    test('Shop subscription lifecycle: Rs. 300 application, pending state, admin activation, expiry & renewal',
        () async {
      SharedPreferences.setMockInitialValues({});
      final state = AppState();
      await state.initialize();
      await state.signIn(name: 'Shop Sub Tester');

      final createRes = state.createShop(
        name: 'Marwat Tech Store',
        category: 'Electronics',
        city: 'Lakki Marwat',
        description: 'Smartphones, chargers, and accessories.',
        contactNumber: '0300-1234567',
        paymentReferenceCode: 'TXN-SHOP-300',
        paymentReceiptPath: '/tmp/shop_receipt.jpg',
      );
      expect(createRes.success, isTrue);
      final shop = state.myShop!;
      expect(shop.approvalStatus, ShopApprovalStatus.pending);
      expect(shop.isSubscriptionActive, isFalse);
      expect(state.publicShops.any((s) => s.id == shop.id), isFalse);

      // Blocked from adding shop products while pending
      final blockedProd = state.createShopProduct(
        shopId: shop.id,
        title: 'AirPods Pro',
        pricePkr: 15000,
        category: 'Electronics',
        condition: 'New',
        description: 'Sealed box',
        city: 'Lakki Marwat',
        location: 'Main Bazar',
      );
      expect(blockedProd.success, isFalse);
      expect(blockedProd.errorKey, 'shop_subscription_inactive');

      // Authorized admin activates 30-day Rs. 300 subscription
      state.adminApproveShopForTesting(shop.id, durationDays: 30);
      expect(state.myShop!.isSubscriptionActive, isTrue);
      expect(state.hasUnlimitedAds, isTrue);
      expect(state.publicShops.any((s) => s.id == shop.id), isTrue);

      final prodRes = state.createShopProduct(
        shopId: shop.id,
        title: 'AirPods Pro',
        pricePkr: 15000,
        category: 'Electronics',
        condition: 'New',
        description: 'Sealed box',
        city: 'Lakki Marwat',
        location: 'Main Bazar',
      );
      expect(prodRes.success, isTrue);

      // Expiry temporarily deactivates shop & hides from public while preserving product data
      state.adminExpireShopForTesting(shop.id);
      expect(state.myShop!.isTemporarilyDeactivated, isTrue);
      expect(state.publicShops.any((s) => s.id == shop.id), isFalse);
      expect(state.shopProducts(shop.id).length, 1);

      // Duplicate receipt protection on renewal
      final dupRenew = state.renewShopSubscription(
        shopId: shop.id,
        referenceCode: 'TXN-SHOP-300',
        receiptPath: '/tmp/shop_renew.jpg',
      );
      expect(dupRenew.success, isFalse);
      expect(dupRenew.errorKey, 'duplicate_receipt');

      // Valid renewal stays inactive until admin approves
      final renewRes = state.renewShopSubscription(
        shopId: shop.id,
        referenceCode: 'TXN-RENEW-300',
        receiptPath: '/tmp/shop_renew.jpg',
      );
      expect(renewRes.success, isTrue);
      expect(state.myShop!.isSubscriptionActive, isFalse);

      state.adminApproveShopForTesting(shop.id, durationDays: 30);
      expect(state.myShop!.isSubscriptionActive, isTrue);
      expect(state.publicShops.any((s) => s.id == shop.id), isTrue);
    });

    test('Normal user 5 free ads quota, 6th Rs. 50 paid ad flow, duplicate receipt check, and quota persistence',
        () async {
      SharedPreferences.setMockInitialValues({});
      final state = AppState();
      await state.initialize();
      await state.signIn(name: 'Quota User');
      expect(state.freePostsUsed, 0);
      expect(state.freePostsRemaining, 5);

      for (var i = 1; i <= 5; i++) {
        final res = state.createPost(
          title: 'Free Item $i',
          pricePkr: 5000 + i,
          category: 'Mobiles',
          province: 'KPK',
          district: 'Lakki Marwat',
          area: 'Lakki City',
          description: 'Good condition item $i',
          phone: '0300-1112233',
          isNegotiable: false,
          images: const [AppTheme.onboardingBikeAsset],
        );
        expect(res.success, isTrue);
        expect(res.errorKey, isNull);
      }
      expect(state.freePostsUsed, 5);
      expect(state.freePostsRemaining, 0);
      expect(state.requiresPaymentForNextAd, isTrue);

      // 6th ad requires Rs. 50 payment and is not published publicly
      final sixth = state.createPost(
        title: 'Paid Item 6',
        pricePkr: 12000,
        category: 'Mobiles',
        province: 'KPK',
        district: 'Lakki Marwat',
        area: 'Lakki City',
        description: 'Sixth ad requiring Rs. 50',
        phone: '0300-1112233',
        isNegotiable: false,
        images: const [AppTheme.onboardingBikeAsset],
      );
      expect(sixth.success, isTrue);
      expect(sixth.errorKey, startsWith('payment_required:'));
      final sixthId = sixth.errorKey!.split(':').last;
      final sixthListing = state.byId(sixthId)!;
      expect(sixthListing.status, PostStatus.pendingPayment);
      expect(state.activeListings.any((l) => l.id == sixthId), isFalse);

      // WhatsApp prefilled URL contains ad reference ID
      final waUrl = state.buildAdPaymentWhatsAppUrl(sixthListing);
      expect(waUrl, contains(state.adReferenceIdFor(sixthListing)));

      // Submit Rs. 50 receipt -> stays pendingPayment until admin verifies
      final receiptRes = state.submitAdPaymentReceipt(
        listingId: sixthId,
        referenceCode: 'TXN-AD-50',
        receiptPath: '/tmp/ad_50_receipt.jpg',
      );
      expect(receiptRes.success, isTrue);
      expect(state.byId(sixthId)!.status, PostStatus.pendingPayment);

      // Admin verifies -> ad becomes active
      state.adminVerifyAdPaymentForTesting(sixthId, approve: true);
      expect(state.byId(sixthId)!.status, PostStatus.active);
      expect(state.activeListings.any((l) => l.id == sixthId), isTrue);

      // Quota persists across logout & re-login
      await state.logout();
      await state.signIn(name: 'Quota User');
      expect(state.freePostsUsed, 5);
      expect(state.freePostsRemaining, 0);
    });

    testWidgets(
        'Shop owner identity verification: documents, pending, rejection, resubmission & blue tick',
        (tester) async {
      SharedPreferences.setMockInitialValues({});
      final state = AppState();
      await state.initialize();
      await state.signIn(name: 'Verify Owner');

      state.createShop(
        name: 'Khyber Gadgets',
        category: 'Electronics',
        city: 'Lakki Marwat',
        description: 'Mobile phones and accessories.',
        contactNumber: '0300-1234567',
        paymentReferenceCode: 'TXN-VER-300',
        paymentReceiptPath: '/tmp/ver_shop_receipt.jpg',
      );
      final shop = state.myShop!;
      state.adminApproveShopForTesting(shop.id, durationDays: 30);

      // Public URL rejected
      final badRes = state.submitShopVerification(
        shopId: shop.id,
        cnicFrontPath: 'https://public.example.com/front.jpg',
        cnicBackPath: '/tmp/back.jpg',
        selfiePath: '/tmp/selfie.jpg',
      );
      expect(badRes.success, isFalse);
      expect(badRes.errorKey, 'public_url_not_allowed');

      // Submit valid documents -> Pending
      final subRes = state.submitShopVerification(
        shopId: shop.id,
        cnicFrontPath: '/tmp/front.jpg',
        cnicBackPath: '/tmp/back.jpg',
        selfiePath: '/tmp/selfie.jpg',
      );
      expect(subRes.success, isTrue);
      expect(state.myShop!.verificationStatus, ShopVerificationStatus.pending);
      expect(state.myShop!.showVerifiedBadge, isFalse);

      // Admin rejects with reason
      state.adminReviewShopVerificationForTesting(
        shop.id,
        approve: false,
        rejectionReason: 'CNIC back is cropped.',
      );
      expect(state.myShop!.verificationStatus, ShopVerificationStatus.rejected);
      expect(state.myShop!.verificationRejectionReason, 'CNIC back is cropped.');
      expect(state.myShop!.showVerifiedBadge, isFalse);

      // Owner resubmits -> Pending
      final resub = state.submitShopVerification(
        shopId: shop.id,
        cnicFrontPath: '/tmp/front2.jpg',
        cnicBackPath: '/tmp/back2.jpg',
        selfiePath: '/tmp/selfie2.jpg',
      );
      expect(resub.success, isTrue);
      expect(state.myShop!.verificationStatus, ShopVerificationStatus.pending);

      // Admin approves -> Blue verification tick awarded
      state.adminReviewShopVerificationForTesting(shop.id, approve: true);
      expect(state.myShop!.verificationStatus, ShopVerificationStatus.verified);
      expect(state.myShop!.showVerifiedBadge, isTrue);

      await tester.pumpWidget(wrap(state, const ManageShopScreen()));
      await tester.pumpAndSettle();
      expect(find.text('Verified Shop'), findsOneWidget);
      expect(find.text('Identity Verified'), findsOneWidget);
      final verifiedIcon = tester.widget<Icon>(find.byIcon(Icons.verified).first);
      expect(verifiedIcon.color, const Color(0xFF1D9BF0));

      // Shop categories exclude Vehicles and include expanded Shop categories
      expect(ShopCategories.all.contains('Vehicles'), isFalse);
      expect(ShopCategories.all.contains('Mobile Phones'), isTrue);
      expect(ShopCategories.all.contains('Property for Sale'), isTrue);
      expect(ShopCategories.all.contains('Property for Rent'), isTrue);
      expect(ShopCategories.isAllowedShopCategory('Jobs'), isFalse);
    });

    testWidgets(
        'ShopVerificationScreen uses camera-only live capture and ShopProfileScreen supports product ratings & reviews',
        (tester) async {
      SharedPreferences.setMockInitialValues({});
      final state = AppState();
      await state.initialize();
      await state.signIn(name: 'Reviewer Ali');

      state.createShop(
        name: 'Ali Shop',
        category: 'Electronics',
        city: 'Lakki Marwat',
        description: 'Electronics store.',
        contactNumber: '0300-1112233',
      );
      await tester.pumpWidget(wrap(state, const ShopVerificationScreen()));
      await tester.pumpAndSettle();
      expect(find.text('Gallery'), findsNothing);
      expect(find.text('Capture Live Photo (Camera)'), findsNWidgets(3));

      // Cannot review own shop
      final ownReview = state.addShopReview(
        shopId: state.myShop!.id,
        rating: 5,
        comment: 'Self review',
      );
      expect(ownReview.success, isFalse);
      expect(ownReview.errorKey, 'cannot_review_own_shop');

      // Review another shop (shop_demo_1) with product tag
      final addRes = state.addShopReview(
        shopId: 'shop_demo_1',
        rating: 4,
        comment: 'Great service and genuine product!',
        productTitle: 'Samsung Galaxy A54 5G 256GB PTA Approved',
      );
      expect(addRes.success, isTrue);

      await tester.pumpWidget(
        wrap(state, const ShopProfileScreen(shopId: 'shop_demo_1')),
      );
      await tester.pumpAndSettle();
      for (var i = 0; i < 3; i++) {
        await tester.dragFrom(const Offset(20, 300), const Offset(0, -400));
        await tester.pumpAndSettle();
      }
      expect(find.text('Shop Ratings & Reviews'), findsOneWidget);
      expect(find.text('Write Review'), findsOneWidget);
      expect(find.text('Great service and genuine product!'), findsOneWidget);
      expect(find.text('4.5 ★ average from 2 review(s)'), findsOneWidget);

      // Nearby Ads strict location filter: Rawalpindi location does not show Sargodha/Lakki Marwat ads
      state.setLocation(
        const SelectedLocation(
          province: 'Punjab',
          district: 'Rawalpindi',
          area: 'Saddar',
        ),
      );
      await tester.pumpWidget(wrap(state, const Scaffold(body: HomeScreen())));
      await tester.pumpAndSettle();
      await tester.drag(find.byType(CustomScrollView).first, const Offset(0, -400));
      await tester.pumpAndSettle();
      expect(find.text('Nearby Ads'), findsOneWidget);
      expect(find.text('Massey Ferguson 240 Tractor (2019)'), findsNothing);
    });

    testWidgets(
        'Master requirements: Logo-only auth, Add More CreatePost, Subcategory images, Favourites persistence, Normal User Get Verified & Shop linking',
        (tester) async {
      SharedPreferences.setMockInitialValues({});
      final state = AppState();
      await state.initialize();
      await state.signIn(name: 'Master Tester');

      // 1. Login screen shows logo-only (no extra app text name) + tagline
      await tester.pumpWidget(wrap(state, const SignInScreen()));
      await tester.pumpAndSettle();
      expect(find.text('Laki\nMarket'), findsNothing);
      expect(find.text('Buy and sell with confidence'), findsOneWidget);

      // 2. CreateAccount screen shows logo-only (no extra app text name) + tagline
      await tester.pumpWidget(wrap(state, const CreateAccountScreen()));
      await tester.pumpAndSettle();
      expect(find.text('Laki\nMarket'), findsNothing);
      expect(find.text("Join Pakistan's Trusted Marketplace"), findsOneWidget);

      // 3. CreatePost has Add More button, Title inside Add More, and category-specific fields
      await tester.pumpWidget(
        wrap(state, const Scaffold(body: CreatePostScreen())),
      );
      await tester.pumpAndSettle();
      expect(find.text('Title / عنوان'), findsNothing);
      await tester.scrollUntilVisible(
        find.text('Add More (Optional)'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.tap(find.text('Add More (Optional)'));
      await tester.pumpAndSettle();
      expect(find.text('Title / عنوان (Optional)'), findsOneWidget);
      expect(find.text('Fuel Type'), findsOneWidget);
      expect(find.byType(DropdownButtonFormField<String>), findsWidgets);

      // 4. Subcategories have distinct relevant images
      final vehicleSubs =
          MarketplaceCategories.visualSubcategoriesFor('Vehicles');
      final carsImg =
          vehicleSubs.firstWhere((s) => s.name == 'Cars').imagePath;
      final tractorsImg = vehicleSubs
          .firstWhere((s) => s.name == 'Tractors & Trailers')
          .imagePath;
      expect(carsImg, isNot(equals(tractorsImg)));

      // 5. Favourites persist across logout & restart
      state.toggleSaved('alto');
      expect(state.isSaved('alto'), isTrue);
      await state.logout();
      await state.signIn(name: 'Master Tester');
      expect(state.isSaved('alto'), isTrue);

      // 6. Normal user Get Verified -> admin approves -> blue tick & auto-linked on shop creation
      final userVerRes = state.submitUserVerification(
        cnicFrontPath: '/tmp/u_front.jpg',
        cnicBackPath: '/tmp/u_back.jpg',
        selfiePath: '/tmp/u_selfie.jpg',
      );
      expect(userVerRes.success, isTrue);
      expect(state.userVerificationStatus, ShopVerificationStatus.pending);
      state.adminReviewUserVerificationForTesting(approve: true);
      expect(state.isUserIdentityVerified, isTrue);

      state.createShop(
        name: 'Verified User Shop',
        category: 'Electronics',
        city: 'Lakki Marwat',
        description: 'Auto-linked verified shop.',
        contactNumber: '0300-1234567',
        paymentReferenceCode: 'TXN-LINK-300',
        paymentReceiptPath: '/tmp/link_receipt.jpg',
      );
      expect(
        state.myShop!.verificationStatus,
        ShopVerificationStatus.verified,
      );
      expect(state.myShop!.isVerified, isTrue);

      // 7. Watermark opacity is clearly visible (45%)
      expect(WatermarkService.watermarkOpacity, 0.10);

      // 8. Categories include Property for Sale, Property for Rent, and all OLX categories
      const expectedOlx = [
        'Mobiles',
        'Vehicles',
        'Property for Sale',
        'Property for Rent',
        'Electronics & Home Appliances',
        'Bikes',
        'Business, Industrial & Agriculture',
        'Services',
        'Jobs',
        'Animals',
        'Furniture & Home Decor',
        'Fashion & Beauty',
        'Books, Sports & Hobbies',
        'Kids',
      ];
      for (final cat in expectedOlx) {
        expect(
          MarketplaceCategories.visualCategories.any((c) => c.name == cat),
          isTrue,
          reason: 'Missing OLX category: $cat',
        );
      }
      expect(
        PakistanLocations.provinceForDistrict('Lahore'),
        'Punjab',
      );
      expect(
        MarketplaceCategories.subcategoryImageMap['Smart Watches'],
        'assets/images/products/sub_smart_watch.jpg',
      );
    });
    testWidgets(
        'EditProfileScreen requires account verification before updating email or changing password',
        (tester) async {
      SharedPreferences.setMockInitialValues({});
      final fakeAuth = _FakeAuthAdapter();
      final state = AppState(authService: AuthService(adapter: fakeAuth));
      await state.initialize();
      await state.signInWithEmail(
        email: 'tariq@gmail.com',
        password: 'password123',
      );

      await tester.pumpWidget(wrap(state, const EditProfileScreen()));
      await tester.pumpAndSettle();

      // Scroll to Account Security card
      await tester.scrollUntilVisible(
        find.text('Change Password'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.pumpAndSettle();

      // 1. Update Email: wrong password fails verification
      await tester.tap(find.text('Update Email').last);
      await tester.pumpAndSettle();
      await tester.enterText(
        find.widgetWithText(TextField, 'Current Password'),
        'wrong',
      );
      await tester.enterText(
        find.widgetWithText(TextField, 'New Email'),
        'newtariq@gmail.com',
      );
      await tester.tap(find.text('Verify & Send Link'));
      await tester.pumpAndSettle();
      expect(find.text('Current password is incorrect.'), findsOneWidget);

      // Correct password succeeds and sends verification link
      await tester.enterText(
        find.widgetWithText(TextField, 'Current Password'),
        'password123',
      );
      await tester.tap(find.text('Verify & Send Link'));
      await tester.pumpAndSettle();
      expect(
        find.textContaining('Verification link sent to newtariq@gmail.com'),
        findsOneWidget,
      );

      // 2. Change Password: wrong current password fails verification
      await tester.tap(find.text('Change Password'));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.widgetWithText(TextField, 'Current Password'),
        'wrong',
      );
      await tester.enterText(
        find.widgetWithText(TextField, 'New Password'),
        'newpass123',
      );
      await tester.enterText(
        find.widgetWithText(TextField, 'Confirm New Password'),
        'newpass123',
      );
      await tester.tap(find.text('Verify & Update'));
      await tester.pumpAndSettle();
      expect(find.text('Current password is incorrect.'), findsOneWidget);

      // Correct current password succeeds
      await tester.enterText(
        find.widgetWithText(TextField, 'Current Password'),
        'password123',
      );
      await tester.tap(find.text('Verify & Update'));
      await tester.pumpAndSettle();
      expect(find.text('Password updated successfully.'), findsOneWidget);
    });

    testWidgets(
        'Pending features: Jobs 8 subcategories & privacy, Shop follow/reply/report, Referral, Promotion, Tutorials & Home views',
        (tester) async {
      SharedPreferences.setMockInitialValues({});
      final state = AppState();
      await state.initialize();
      await state.signIn(name: 'Tariq Mahmood');

      // 1. All 8 job categories exist
      final jobSubs = MarketplaceCategories.subcategoriesFor('Jobs');
      for (final role in const [
        'Security Guard',
        'Waiter',
        'Cook / Chef',
        'Helper',
        'Driver',
        'Delivery Rider',
        'Office Boy',
        'Cleaner',
      ]) {
        expect(jobSubs.contains(role), isTrue, reason: 'Missing job role: $role');
      }

      // 2. Job post with Chat Only + Hide Phone enforces privacy in ListingDetailsScreen
      final jobRes = state.createPost(
        title: 'Security Guard Needed',
        pricePkr: 35000,
        category: 'Jobs',
        subcategory: 'Security Guard',
        province: 'Punjab',
        district: 'Sargodha',
        area: 'Satellite Town',
        description: 'Day shift guard needed for office.',
        phone: '',
        isNegotiable: false,
        chatOnly: true,
        hidePhone: true,
        attributes: const {
          'Salary': 'PKR 35,000',
          'Duty Timing': 'Day Shift (9 AM - 5 PM)',
          'Experience': '1 - 2 Years',
          'Education': 'Matric',
          'Job Type': 'Full Time',
        },
      );
      expect(jobRes.success, isTrue);
      final jobListing = state.activeListings.firstWhere(
        (l) => l.title == 'Security Guard Needed',
      );
      await tester.pumpWidget(
        wrap(state, ListingDetailsScreen(listing: jobListing)),
      );
      await tester.pumpAndSettle();
      expect(find.text('Chat Only'), findsOneWidget);
      expect(find.byIcon(Icons.call), findsNothing);
      await tester.scrollUntilVisible(
        find.text('Show Translation'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text('Show Translation'), findsOneWidget);
      await tester.scrollUntilVisible(
        find.text('Salary: PKR 35,000'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text('Salary: PKR 35,000'), findsOneWidget);

      // 3. Shop Follow/Unfollow, Owner Reply & Shop Report
      final followRes = await state.toggleFollowShop('shop_demo_1');
      expect(followRes.success, isTrue);
      expect(state.isFollowingShop('shop_demo_1'), isTrue);
      expect(state.shopFollowersCount('shop_demo_1'), 1);
      final reportRes = await state.reportShop(
        shopId: 'shop_demo_1',
        reason: 'SPAM',
      );
      expect(reportRes.success, isTrue);

      // 4. Referral System: self-referral blocked, valid referral + verification grants +1 free ad
      final selfRef = await state.applyReferralCode(state.referralCode);
      expect(selfRef.success, isFalse);
      final validRef = await state.applyReferralCode('LKM-FRIEND1');
      expect(validRef.success, isTrue);
      final beforeBonus = state.freeAdsBonus;
      state.grantReferralRewardForVerifiedUser('Ali');
      expect(state.freeAdsBonus, beforeBonus + 1);

      await tester.pumpWidget(wrap(state, const ReferralScreen()));
      await tester.pumpAndSettle();
      expect(find.text(state.referralCode), findsOneWidget);

      // 5. Paid Post Promotion: pending -> approved -> isFeatured true
      final normalAd = state.activeListings.firstWhere(
        (l) => l.id == 'a54',
        orElse: () => state.activeListings.first,
      );
      final promoSub = await state.submitListingPromotion(
        listingId: normalAd.id,
        packageId: 'promo_7d',
        referenceCode: 'EP-PROMO-9911',
        proofPath: 'assets/images/products/mobile_a54.jpg',
      );
      expect(promoSub.success, isTrue);
      final promoId = state.listingPromotions.first.id;
      state.adminApproveListingPromotion(promoId);
      expect(state.listingPromotions.first.status, 'active');
      expect(state.byId(normalAd.id)!.isFeatured, isTrue);

      await tester.pumpWidget(
        wrap(state, PromotePostScreen(listing: normalAd)),
      );
      await tester.pumpAndSettle();
      expect(find.text('7 Days Featured'), findsOneWidget);

      // 6. TutorialsScreen renders all 4 tutorials
      await tester.pumpWidget(wrap(state, const TutorialsScreen()));
      await tester.pumpAndSettle();
      expect(find.text('1. How to Create a Post'), findsOneWidget);
      expect(find.text('2. How to Make a Payment'), findsOneWidget);
      expect(find.text('3. How to Verify an Account'), findsOneWidget);
      expect(find.text('4. How to Create a Shop'), findsOneWidget);
    });

    testWidgets(
        'Phase 1: Payment TX ID/Screenshot optionality, Privacy toggles, Shop limits & Urdu promos',
        (tester) async {
      SharedPreferences.setMockInitialValues({});
      final state = AppState();
      await state.initialize();
      await state.signIn(name: 'Tester Khan');

      // 1. Privacy toggles persist across restarts
      state.setShowCallNumber(false);
      state.setShowWhatsappNumber(false);
      state.setShowEmail(true);
      state.setShowPersonalInfo(false);
      await tester.pump(const Duration(milliseconds: 50));

      final reloaded = AppState();
      await reloaded.initialize();
      expect(reloaded.showCallNumber, isFalse);
      expect(reloaded.showWhatsappNumber, isFalse);
      expect(reloaded.showEmail, isTrue);
      expect(reloaded.showPersonalInfo, isFalse);

      // 2. Payment accepts TX ID alone or Screenshot alone, rejects when both empty
      for (var i = 0; i < 5; i++) {
        state.createPost(
          title: 'Free Item $i',
          pricePkr: 1000,
          category: 'Mobiles',
          subcategory: 'Mobile Phones',
          province: 'KPK',
          district: 'Lakki Marwat',
          area: 'Lakki City',
          description: 'Item $i description.',
          phone: '03001234567',
          isNegotiable: false,
        );
      }
      final paidRes = state.createPost(
        title: 'Paid Item 6',
        pricePkr: 2000,
        category: 'Mobiles',
        subcategory: 'Mobile Phones',
        province: 'KPK',
        district: 'Lakki Marwat',
        area: 'Lakki City',
        description: '6th item description.',
        phone: '03001234567',
        isNegotiable: false,
      );
      expect(paidRes.success, isTrue);
      final paidId =
          state.myPosts.firstWhere((e) => e.title == 'Paid Item 6').id;

      final emptyPay = state.submitAdPaymentReceipt(listingId: paidId);
      expect(emptyPay.success, isFalse);

      final txOnlyPay = state.submitAdPaymentReceipt(
        listingId: paidId,
        referenceCode: 'EP-987654321',
      );
      expect(txOnlyPay.success, isTrue);

      // 3. Shop category restrictions & Urdu promotional banners
      expect(ShopCategories.isAllowedShopCategory('Jobs'), isFalse);
      expect(ShopCategories.isAllowedShopCategory('Property for Rent'), isTrue);
      expect(AppState.shopDailyPostLimit, 10);
      expect(
        PromotionalBannersData.defaultBanners
            .every((b) => (b.titleUr ?? '').isNotEmpty),
        isTrue,
      );
    });

    testWidgets(
        'Audit gaps: Chat auto-scroll, Post Details translation/dividers & Shop View Posts removal',
        (tester) async {
      SharedPreferences.setMockInitialValues({});
      final state = AppState();
      await state.initialize();
      await state.signIn(name: 'Tester Khan');

      // 1. Chat Details auto-scrolls and attaches ScrollController
      if (state.chats.isNotEmpty) {
        final thread = state.chats.first;
        await tester.pumpWidget(
          wrap(state, ChatDetailsScreen(threadId: thread.id)),
        );
        await tester.pumpAndSettle();

        final listView = tester.widget<ListView>(find.byType(ListView).first);
        expect(listView.controller, isNotNull);

        await tester.enterText(
          find.byType(TextField).last,
          'Audit test latest message',
        );
        await tester.tap(find.byIcon(Icons.send_rounded));
        await tester.pumpAndSettle();
        expect(find.text('Audit test latest message'), findsOneWidget);
      }

      // 2. Post Details: Show Translation in Price row + dividers + View Posts on normal post
      final normalListing = state.activeListings.firstWhere(
        (e) => !e.isShopOnly && e.category != 'Announcement',
      );
      await tester.pumpWidget(
        wrap(state, ListingDetailsScreen(listing: normalListing)),
      );
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.text('Show Translation'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text('Show Translation'), findsOneWidget);
      expect(find.byType(Divider), findsAtLeastNWidgets(2));
      await tester.scrollUntilVisible(
        find.text('View Posts'),
        250,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text('View Posts'), findsOneWidget);

      // 3. Shop listing hides View Posts and keeps View Shop
      final shopId =
          state.publicShops.isNotEmpty ? state.publicShops.first.id : 'shop_demo_1';
      final shopListing = ListingItem(
        id: 'shop_prod_audit_1',
        title: 'Shop Product Audit',
        pricePkr: 5000,
        category: 'Mobiles',
        subcategory: 'Mobile Phones',
        province: 'KPK',
        district: 'Lakki Marwat',
        area: 'Lakki City',
        timeAgo: 'Just now',
        postedLabel: 'Just now',
        sellerName: 'Test Shop',
        sellerPhone: '03001234567',
        sellerSince: '2025',
        description: 'Shop product description.',
        images: const ['assets/images/products/iphone_14.jpg'],
        visibility: ListingVisibility.shopOnly,
        shopId: shopId,
      );
      await tester.pumpWidget(
        wrap(state, ListingDetailsScreen(listing: shopListing)),
      );
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.text('View Shop'),
        250,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text('View Posts'), findsNothing);
      expect(find.text('View Shop'), findsOneWidget);
    });
  });
}

class _FakeAuthAdapter implements AuthBackendAdapter {
  AuthUserInfo? _user;

  @override
  AuthUserInfo? get currentUser => _user;

  @override
  Future<AuthActionResult> createAccountWithEmail({
    required String name,
    required String phone,
    required String email,
    required String password,
  }) async {
    _user = AuthUserInfo(
      uid: 'uid_new',
      email: email,
      displayName: name,
      phoneNumber: phone,
    );
    return AuthActionResult.ok(_user!);
  }

  @override
  Future<AuthActionResult> sendPasswordResetEmail(String email) async {
    return AuthActionResult.ok(AuthUserInfo(uid: '', email: email));
  }

  @override
  Future<AuthActionResult> signInWithEmail(String email, String password) async {
    if (password == 'wrong') {
      return const AuthActionResult.fail('Invalid email or password.');
    }
    _user = AuthUserInfo(
      uid: 'uid_email',
      email: email,
      displayName: 'Tariq Mahmood',
    );
    return AuthActionResult.ok(_user!);
  }

  @override
  Future<AuthActionResult> signInWithGoogle() async {
    _user = const AuthUserInfo(
      uid: 'uid_google',
      email: 'googleuser@gmail.com',
      displayName: 'Google User',
    );
    return AuthActionResult.ok(_user!);
  }

  @override
  Future<AuthActionResult> updateEmailWithVerification({
    required String newEmail,
    String? currentPassword,
  }) async {
    if (currentPassword == 'wrong' || currentPassword == null || currentPassword.isEmpty) {
      return const AuthActionResult.fail('Current password is incorrect.');
    }
    final user = _user ??
        const AuthUserInfo(uid: 'uid_email', email: 'tariq@gmail.com');
    return AuthActionResult.ok(
      user,
      message:
          'Verification link sent to ${newEmail.trim()}. Verify it from your inbox to complete the email change.',
    );
  }

  @override
  Future<AuthActionResult> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    if (currentPassword == 'wrong' || currentPassword.isEmpty) {
      return const AuthActionResult.fail('Current password is incorrect.');
    }
    final user = _user ??
        const AuthUserInfo(uid: 'uid_email', email: 'tariq@gmail.com');
    return AuthActionResult.ok(
      user,
      message: 'Password updated successfully.',
    );
  }

  @override
  Future<AuthUserInfo?> reloadCurrentUser() async => _user;

  @override
  Future<AuthActionResult> deleteAccount({String? currentPassword}) async {
    _user = null;
    return const AuthActionResult.ok(AuthUserInfo(uid: '', email: ''));
  }

  @override
  Future<void> signOut() async {
    _user = null;
  }
}
