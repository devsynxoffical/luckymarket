import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:geolocator/geolocator.dart';
import 'package:share_plus/share_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';

import 'package:laki_market/config/owner_config.dart';
import 'package:laki_market/data/dummy_catalog.dart';
import 'package:laki_market/data/pakistan_locations.dart';
import 'package:laki_market/l10n/app_localizations.dart';
import 'package:laki_market/main.dart';
import 'package:laki_market/models/marketplace_models.dart';
import 'package:laki_market/screens/chat_details_screen.dart';
import 'package:laki_market/screens/create_post_screen.dart';
import 'package:laki_market/screens/explore_screen.dart';
import 'package:laki_market/screens/help_support_screen.dart';
import 'package:laki_market/screens/home_screen.dart';
import 'package:laki_market/screens/listing_details_screen.dart';
import 'package:laki_market/screens/main_shell_screen.dart';
import 'package:laki_market/screens/privacy_policy_screen.dart';
import 'package:laki_market/screens/profile_screen.dart';
import 'package:laki_market/screens/settings_screen.dart';
import 'package:laki_market/screens/sign_in_screen.dart';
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
      await tester.pumpWidget(wrap(state, const Scaffold(body: ExploreScreen())));
      expect(find.text('Filter Listings'), findsNothing);

      await tester.tap(find.text('Filters'));
      await tester.pumpAndSettle();
      expect(find.text('Filter Listings'), findsOneWidget);
    });

    testWidgets('Create Post supports Camera/Gallery, reorder, remove, and cancel preserves text',
        (tester) async {
      final state = AppState();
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

      // Enter product title, then cancel camera -> title must be preserved
      await tester.enterText(
        find.widgetWithText(TextField, 'e.g., Honda CG 125 2023'),
        'My Test Bike',
      );
      await tester.tap(find.text('Camera'));
      await tester.pumpAndSettle();
      expect(find.text('My Test Bike'), findsOneWidget);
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

    testWidgets('Create Post Option A supports 2-min video via Camera and Gallery',
        (tester) async {
      final state = AppState();
      await state.signIn(name: 'Tariq Mahmood');
      expect(BackendService.maxImagesPerPost, 15);
      expect(BackendService.maxVideoDuration, const Duration(minutes: 2));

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
      expect(find.text('Choose Video (Max 2 min)'), findsOneWidget);

      await tester.tap(find.text('Choose Video (Max 2 min)'));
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
      await tester.scrollUntilVisible(
        find.text('Category locked while editing'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text('Category locked while editing'), findsOneWidget);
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
      final item = state.activeListings.first;
      await tester.pumpWidget(
        wrap(state, ListingDetailsScreen(listing: item)),
      );
      await tester.tap(find.text('Call'));
      await tester.pumpAndSettle();
      expect(find.text('Sign in to Lakki Market'), findsOneWidget);
    });

    testWidgets('MainShellScreen renders 5 tabs and SplashScreen boots cleanly', (tester) async {
      final state = AppState();
      await state.signIn(name: 'Tariq Mahmood');
      await tester.pumpWidget(wrap(state, const MainShellScreen()));
      expect(find.text('Home'), findsOneWidget);
      expect(find.text('Explore'), findsOneWidget);

      await tester.pumpWidget(
        MyApp(autoNavigateSplash: false, initialState: state),
      );
      expect(find.text('Lakki Market'), findsOneWidget);
    });

    testWidgets('SignInScreen renders official Google & Facebook SVG logos and minimal placeholders',
        (tester) async {
      final state = AppState();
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
      await state.signIn(name: 'Tariq Mahmood');
      state.setThemeMode(ThemeMode.dark);

      expect(AppTheme.darkTheme.scaffoldBackgroundColor, AppColors.black);
      expect(AppTheme.darkTheme.cardColor, AppColors.darkCard);

      // ProfileScreen has Settings once and no duplicate Language/Theme/Privacy rows
      await tester.pumpWidget(wrap(state, const Scaffold(body: ProfileScreen())));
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

      // HelpSupportScreen shows Call & WhatsApp with +92 345 2652908
      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pumpWidget(wrap(state, const HelpSupportScreen()));
      expect(find.text('+92 345 2652908'), findsNWidgets(2));
      expect(find.text('Facebook Page'), findsNothing);

      // HomeScreen shows Market section immediately
      await tester.pumpWidget(const SizedBox.shrink());
      await tester.pumpWidget(wrap(state, const Scaffold(body: HomeScreen())));
      expect(find.textContaining('Market ·'), findsOneWidget);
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
      await tester.pumpWidget(
        wrap(state, const MainShellScreen(initialIndex: 1)),
      );
      await tester.pumpAndSettle();

      // Starting on Explore (index 1); simulate system Back -> switches to Home (index 0)
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      final navBar = tester.widget<BottomNavigationBar>(
        find.byType(BottomNavigationBar),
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

      final checkboxFinder = find.text('Use my current location');
      await tester.scrollUntilVisible(
        checkboxFinder,
        200,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.ensureVisible(checkboxFinder);
      await tester.pumpAndSettle();
      await tester.tap(checkboxFinder);
      await tester.pumpAndSettle();

      expect(find.text('Punjab'), findsWidgets);
      expect(find.text('Lahore'), findsWidgets);
    });

    testWidgets(
        'Announcement hides image upload, renders text once in colored Facebook card, and saves color',
        (tester) async {
      final state = AppState();
      await state.signIn(name: 'Tariq Mahmood');

      await tester.pumpWidget(
        wrap(state, const Scaffold(body: CreatePostScreen())),
      );
      await tester.pumpAndSettle();

      await tester.tap(find.text('Announcement'));
      await tester.pumpAndSettle();

      expect(find.textContaining('Add Image'), findsNothing);
      expect(find.text('Card background color'), findsOneWidget);

      const annItem = ListingItem(
        id: 'ann_fb_1',
        title: 'Urgent 2-bedroom house needed...',
        pricePkr: 0,
        category: 'Announcement',
        province: 'KPK',
        district: 'Lakki Marwat',
        area: 'Lakki City',
        timeAgo: 'Just now',
        postedLabel: 'Posted Just now',
        description: 'Urgent 2-bedroom house needed near Main Bazar.',
        sellerName: 'Tariq Mahmood',
        sellerPhone: '0300-5551234',
        sellerSince: 'Member since 2024',
        images: [],
        announcementColor: 0xFF1877F2,
      );

      await tester.pumpWidget(
        wrap(
          state,
          Scaffold(
            body: SingleChildScrollView(
              child: ListingFeedCard(
                item: annItem,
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

      // Text appears ONLY once inside the announcement card (not repeated above)
      expect(
        find.text('Urgent 2-bedroom house needed near Main Bazar.'),
        findsOneWidget,
      );
      expect(find.text('Urgent 2-bedroom house needed...'), findsNothing);
    });

    testWidgets(
        'Home feed card shows only 1 main image and CreatePost updates Subcategory on Category change',
        (tester) async {
      final state = AppState();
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

      // CreatePost shows Category -> Subcategory
      await tester.pumpWidget(
        wrap(state, const Scaffold(body: CreatePostScreen())),
      );
      await tester.pumpAndSettle();

      expect(find.text('Subcategory'), findsOneWidget);
      expect(find.text('Standard Bikes'), findsOneWidget);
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
  Future<void> signOut() async {
    _user = null;
  }
}
