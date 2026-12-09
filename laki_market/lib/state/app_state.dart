import 'dart:async';
import 'package:flutter/material.dart';

import '../config/owner_config.dart';
import '../data/dummy_catalog.dart';
import '../data/pakistan_locations.dart';
import '../models/marketplace_models.dart';
import '../services/auth_service.dart';
import '../services/backend_service.dart';
import '../services/contact_service.dart';
import '../services/location_service.dart';
import '../services/share_service.dart';
import '../theme/app_theme.dart';

/// Central persistent state for Lakki Market navigation, auth, listings, location,
/// localization, search, moderation, and settings.
class AppState extends ChangeNotifier {
  AppState({
    BackendService? backendService,
    LocationService? locationService,
    ContactService? contactService,
    ShareService? shareService,
    AuthService? authService,
    OwnerConfig? ownerConfig,
  })  : _backend = backendService ?? BackendService(),
        _locationService = locationService ?? LocationService(),
        _contactService = contactService ?? ContactService(),
        _shareService = shareService ?? ShareService(),
        _authService = authService ?? AuthService(),
        _ownerConfig = ownerConfig ?? OwnerConfig.defaultConfig;

  final BackendService _backend;
  final LocationService _locationService;
  final ContactService _contactService;
  final ShareService _shareService;
  final AuthService _authService;
  final OwnerConfig _ownerConfig;

  bool _initialized = false;
  bool _isLoggedIn = false;
  bool _sessionExpired = false;
  bool _hasSeenOnboarding = false;
  ThemeMode _themeMode = ThemeMode.light;
  bool _isUrdu = false;
  bool _notificationsEnabled = true;

  String _userId = 'tariq_mahmood';
  String _userName = 'Tariq Mahmood';
  String _userPhone = '0300-5551234';
  String _userEmail = 'tariq.mahmood@gmail.com';
  String? _userPhotoPath;
  SelectedLocation _currentLocation = const SelectedLocation(
    province: 'KPK',
    district: 'Lakki Marwat',
    area: 'Lakki City',
  );
  LocationFetchResult? _lastLocationResult;
  bool _isDetectingLocation = false;

  int _freePostsUsed = 2;
  final Set<String> _savedIds = {'cg125'};
  final List<String> _recentlyViewedIds = ['a54', 'alto'];
  List<String> _searchHistory = [];
  Map<String, String> _blockedUsers = {};
  List<UserReport> _reports = [];
  bool _isSearching = false;
  String? _searchErrorKey;

  late List<ListingItem> _listings = _initialListings();
  late List<ChatThread> _chats = _initialChats();
  late List<AppNotification> _notifications = _initialNotifications();

  bool get isInitialized => _initialized;
  bool get isLoggedIn => _isLoggedIn;
  bool get sessionExpired => _sessionExpired;
  bool get hasSeenOnboarding => _hasSeenOnboarding;
  ThemeMode get themeMode => _themeMode;
  bool get isUrdu => _isUrdu;

  String get userId => _userId;
  String get userName => _userName;
  String get userPhone => _userPhone;
  String get userEmail => _userEmail;
  String? get userPhotoPath => _userPhotoPath;
  SelectedLocation get currentLocation => _currentLocation;
  String get selectedDistrict =>
      _currentLocation.isAllPakistan ? 'All' : _currentLocation.district;
  String get userArea =>
      _currentLocation.isAllPakistan ? 'All' : _currentLocation.area;
  LocationFetchResult? get lastLocationResult => _lastLocationResult;
  bool get isDetectingLocation => _isDetectingLocation;

  ContactService get contactService => _contactService;
  ShareService get shareService => _shareService;
  OwnerConfig get ownerConfig => _ownerConfig;
  bool get notificationsEnabled => _notificationsEnabled;

  int get freePostsRemaining => (5 - _freePostsUsed).clamp(0, 5);
  int get freePostsUsed => _freePostsUsed;

  List<String> get searchHistory => List.unmodifiable(_searchHistory);
  Map<String, String> get blockedUsers => Map.unmodifiable(_blockedUsers);
  List<UserReport> get reports => List.unmodifiable(_reports);
  bool get isSearching => _isSearching;
  String? get searchErrorKey => _searchErrorKey;

  bool isUserBlocked(String userId) => _blockedUsers.containsKey(userId);

  List<ListingItem> get activeListings {
    final visible = _listings
        .where(
          (e) =>
              e.status == PostStatus.active &&
              !_blockedUsers.containsKey(e.effectiveOwnerId),
        )
        .toList();
    visible.sort((a, b) {
      final rankA = PakistanLocations.priorityRank(
        userLocation: _currentLocation,
        itemProvince: a.province,
        itemDistrict: a.district,
        itemArea: a.area,
      );
      final rankB = PakistanLocations.priorityRank(
        userLocation: _currentLocation,
        itemProvince: b.province,
        itemDistrict: b.district,
        itemArea: b.area,
      );
      if (rankA != rankB) return rankA.compareTo(rankB);
      return b.createdAtMs.compareTo(a.createdAtMs);
    });
    return visible;
  }

  List<ListingItem> get soldListings => _listings
      .where(
        (e) =>
            e.status == PostStatus.sold &&
            !_blockedUsers.containsKey(e.effectiveOwnerId),
      )
      .toList();

  List<ListingItem> get myPosts =>
      _listings.where((e) => e.effectiveOwnerId == _userId).toList();

  List<ListingItem> get savedListings => _listings
      .where(
        (e) =>
            _savedIds.contains(e.id) &&
            !_blockedUsers.containsKey(e.effectiveOwnerId),
      )
      .toList();

  List<ListingItem> get recentlyViewedListings => _recentlyViewedIds
      .map((id) => _listings.where((e) => e.id == id).firstOrNull)
      .whereType<ListingItem>()
      .where((e) => !_blockedUsers.containsKey(e.effectiveOwnerId))
      .toList();

  List<ChatThread> get chats => List.unmodifiable(
        _chats.where((c) => !_blockedUsers.containsKey(c.effectivePeerId)),
      );
  List<AppNotification> get notifications => List.unmodifiable(_notifications);

  int get unreadNotificationCount =>
      _notifications.where((n) => n.isUnread).length;

  bool isSaved(String id) => _savedIds.contains(id);

  /// Loads persisted configuration, session, language, theme, location,
  /// search history, blocked users, and reports on startup.
  Future<void> initialize() async {
    if (_initialized) return;
    _isUrdu = await _backend.loadIsUrdu();
    _themeMode = await _backend.loadThemeMode();
    _hasSeenOnboarding = await _backend.loadHasSeenOnboarding();

    final savedLoc = await _backend.loadSelectedLocation();
    if (savedLoc != null) {
      _currentLocation = savedLoc;
    }

    _searchHistory = await _backend.loadSearchHistory();
    _blockedUsers = await _backend.loadBlockedUsers();
    _reports = await _backend.loadReports();
    _notificationsEnabled = await _backend.loadNotificationsEnabled();
    _userPhotoPath = await _backend.loadUserPhotoPath();

    final customListings = await _backend.loadCustomListings();
    if (customListings.isNotEmpty) {
      final existingIds = _listings.map((e) => e.id).toSet();
      final merged = [
        ...customListings,
        ..._listings.where((e) => !existingIds.contains(e.id) &&
            !customListings.any((c) => c.id == e.id)),
      ];
      _listings = merged;
    }

    final fbUser = _authService.currentUser;
    if (fbUser != null) {
      await _applyAuthenticatedUser(fbUser);
    } else {
      final session = await _backend.loadSession();
      if (session != null) {
        if (session.isValid) {
          _isLoggedIn = true;
          _sessionExpired = false;
          _userId = session.userId;
          _userName = session.userName;
          _userPhone = session.userPhone;
          _userEmail = session.userEmail;
        } else {
          _isLoggedIn = false;
          _sessionExpired = true;
          await _backend.clearSession();
        }
      }
    }

    _initialized = true;
    notifyListeners();
  }

  void completeOnboarding() {
    _hasSeenOnboarding = true;
    unawaited(_backend.saveHasSeenOnboarding(true));
    notifyListeners();
  }

  Future<void> _applyAuthenticatedUser(AuthUserInfo user) async {
    _isLoggedIn = true;
    _sessionExpired = false;
    _hasSeenOnboarding = true;
    if (user.displayName != null && user.displayName!.trim().isNotEmpty) {
      _userName = user.displayName!.trim();
    } else if (user.email.isNotEmpty) {
      _userName = user.email.split('@').first;
    }
    if (user.phoneNumber != null && user.phoneNumber!.trim().isNotEmpty) {
      _userPhone = user.phoneNumber!.trim();
    }
    if (user.email.trim().isNotEmpty) {
      _userEmail = user.email.trim();
    }
    _userId = user.uid.isNotEmpty
        ? user.uid
        : _userName.trim().toLowerCase().replaceAll(RegExp(r'\s+'), '_');
    await _backend.createSession(
      userId: _userId,
      userName: _userName,
      userPhone: _userPhone,
      userEmail: _userEmail,
    );
  }

  Future<AuthActionResult> signInWithEmail({
    required String email,
    required String password,
  }) async {
    final res = await _authService.signInWithEmail(
      email: email,
      password: password,
    );
    if (res.success && res.user != null) {
      await _applyAuthenticatedUser(res.user!);
      notifyListeners();
    }
    return res;
  }

  Future<AuthActionResult> registerWithEmail({
    required String name,
    required String phone,
    required String email,
    required String password,
  }) async {
    final res = await _authService.createAccountWithEmail(
      name: name,
      phone: phone,
      email: email,
      password: password,
    );
    if (res.success && res.user != null) {
      await _applyAuthenticatedUser(res.user!);
      notifyListeners();
    }
    return res;
  }

  Future<AuthActionResult> signInWithGoogle() async {
    final res = await _authService.signInWithGoogle();
    if (res.success && res.user != null) {
      await _applyAuthenticatedUser(res.user!);
      notifyListeners();
    }
    return res;
  }

  Future<AuthActionResult> signInWithFacebook() {
    return _authService.signInWithFacebook();
  }

  Future<AuthActionResult> sendPasswordReset(String email) {
    return _authService.sendPasswordResetEmail(email);
  }

  Future<void> signIn({String? name, String? phone, String? email}) async {
    _isLoggedIn = true;
    _sessionExpired = false;
    _hasSeenOnboarding = true;
    if (name != null && name.trim().isNotEmpty) _userName = name.trim();
    if (phone != null && phone.trim().isNotEmpty) _userPhone = phone.trim();
    if (email != null && email.trim().isNotEmpty) _userEmail = email.trim();
    _userId = _userName.trim().toLowerCase().replaceAll(RegExp(r'\s+'), '_');
    await _backend.createSession(
      userId: _userId,
      userName: _userName,
      userPhone: _userPhone,
      userEmail: _userEmail,
    );
    notifyListeners();
  }

  void continueAsGuest() {
    _isLoggedIn = false;
    _sessionExpired = false;
    _hasSeenOnboarding = true;
    unawaited(_backend.saveHasSeenOnboarding(true));
    notifyListeners();
  }

  Future<void> logout() async {
    _isLoggedIn = false;
    _sessionExpired = false;
    await _authService.signOut();
    await _backend.clearSession();
    notifyListeners();
  }

  void setDistrict(String district) {
    if (district == 'All' || district == 'All Pakistan') {
      resetLocationToAllPakistan();
      return;
    }
    for (final p in PakistanLocations.provinces) {
      final districts = PakistanLocations.districtsFor(p);
      if (districts.contains(district)) {
        final areas = PakistanLocations.areasFor(p, district);
        setLocation(
          SelectedLocation(
            province: p,
            district: district,
            area: areas.isNotEmpty ? areas.first : district,
          ),
        );
        return;
      }
    }
  }

  void setLocation(SelectedLocation location) {
    _currentLocation = location;
    unawaited(_backend.saveSelectedLocation(location));
    notifyListeners();
  }

  void resetLocationToAllPakistan() {
    _currentLocation = const SelectedLocation.allPakistan();
    unawaited(_backend.saveSelectedLocation(_currentLocation));
    notifyListeners();
  }

  Future<bool> openLocationSettings() => _locationService.openLocationSettings();

  Future<bool> openAppSettings() => _locationService.openAppSettings();

  Future<LocationFetchResult> detectLocationViaGps() async {
    _isDetectingLocation = true;
    notifyListeners();
    final result = await _locationService.detectCurrentPakistanArea();
    _lastLocationResult = result;
    _isDetectingLocation = false;
    if (result.isSuccess && result.area != null) {
      final area = result.area!;
      _currentLocation = SelectedLocation(
        province: area.province,
        district: area.district,
        area: area.name,
      );
      await _backend.saveSelectedLocation(_currentLocation);
    }
    notifyListeners();
    return result;
  }

  void setThemeMode(ThemeMode mode) {
    _themeMode = mode;
    unawaited(_backend.saveThemeMode(mode));
    notifyListeners();
  }

  void setLanguage({required bool isUrdu}) {
    _isUrdu = isUrdu;
    unawaited(_backend.saveIsUrdu(isUrdu));
    notifyListeners();
  }

  void setNotificationsEnabled(bool enabled) {
    _notificationsEnabled = enabled;
    unawaited(_backend.saveNotificationsEnabled(enabled));
    notifyListeners();
  }

  void setUserPhotoPath(String path) {
    _userPhotoPath = path;
    unawaited(_backend.saveUserPhotoPath(path));
    notifyListeners();
  }

  void updateProfile({
    required String name,
    required String phone,
    required String email,
    String? province,
    String? district,
    String? area,
  }) {
    _userName = name.trim();
    _userPhone = phone.trim();
    _userEmail = email.trim();
    if (district != null && district.isNotEmpty) {
      _currentLocation = SelectedLocation(
        province: province ?? _currentLocation.province,
        district: district,
        area: (area != null && area.trim().isNotEmpty)
            ? area.trim()
            : _currentLocation.area,
      );
      unawaited(_backend.saveSelectedLocation(_currentLocation));
    }
    if (_isLoggedIn) {
      unawaited(
        _backend.createSession(
          userId: _userId,
          userName: _userName,
          userPhone: _userPhone,
          userEmail: _userEmail,
        ),
      );
    }
    notifyListeners();
  }

  void toggleSaved(String id) {
    if (_savedIds.contains(id)) {
      _savedIds.remove(id);
    } else {
      _savedIds.add(id);
    }
    notifyListeners();
  }

  void recordView(String id) {
    _recentlyViewedIds.remove(id);
    _recentlyViewedIds.insert(0, id);
    if (_recentlyViewedIds.length > 10) {
      _recentlyViewedIds.removeLast();
    }
    notifyListeners();
  }

  void addSearchHistory(String query) {
    final trimmed = query.trim();
    if (trimmed.isEmpty) return;
    _searchHistory = [
      trimmed,
      ..._searchHistory.where((q) => q.toLowerCase() != trimmed.toLowerCase()),
    ].take(10).toList();
    unawaited(_backend.saveSearchHistory(_searchHistory));
    notifyListeners();
  }

  void removeSearchHistoryItem(String query) {
    _searchHistory = _searchHistory.where((q) => q != query).toList();
    unawaited(_backend.saveSearchHistory(_searchHistory));
    notifyListeners();
  }

  void clearSearchHistory() {
    _searchHistory = [];
    unawaited(_backend.saveSearchHistory(_searchHistory));
    notifyListeners();
  }

  List<ListingItem> searchListings({
    required String query,
    String category = 'All',
    bool showSold = false,
    String? province,
    String? district,
    String? area,
    int? minPrice,
    int? maxPrice,
  }) {
    final normalizedQuery = query.trim().toLowerCase();
    final terms = normalizedQuery.isEmpty
        ? const <String>[]
        : normalizedQuery.split(RegExp(r'\s+')).where((t) => t.isNotEmpty).toList();

    final results = _listings.where((item) {
      if (_blockedUsers.containsKey(item.effectiveOwnerId)) return false;
      final matchesStatus = showSold
          ? item.status == PostStatus.sold
          : item.status == PostStatus.active;
      if (!matchesStatus) return false;
      if (category != 'All' && item.category != category) return false;
      if (province != null &&
          province != 'All' &&
          province != 'All Pakistan' &&
          item.province != province) {
        return false;
      }
      if (district != null &&
          district != 'All' &&
          district != 'All Districts' &&
          item.district != district) {
        return false;
      }
      if (area != null &&
          area != 'All' &&
          area != 'All Areas' &&
          item.area != area) {
        return false;
      }
      if (minPrice != null && item.pricePkr < minPrice) return false;
      if (maxPrice != null && item.pricePkr > maxPrice) return false;

      if (terms.isNotEmpty) {
        final haystack = [
          item.title,
          item.category,
          item.description,
          item.province,
          item.district,
          item.area,
          item.sellerName,
          ...item.keywords,
        ].join(' ').toLowerCase();
        for (final term in terms) {
          if (!haystack.contains(term)) return false;
        }
      }
      return true;
    }).toList();

    results.sort((a, b) {
      final rankA = PakistanLocations.priorityRank(
        userLocation: _currentLocation,
        itemProvince: a.province,
        itemDistrict: a.district,
        itemArea: a.area,
      );
      final rankB = PakistanLocations.priorityRank(
        userLocation: _currentLocation,
        itemProvince: b.province,
        itemDistrict: b.district,
        itemArea: b.area,
      );
      if (rankA != rankB) return rankA.compareTo(rankB);
      return b.createdAtMs.compareTo(a.createdAtMs);
    });
    return results;
  }

  BackendActionResult createPost({
    required String title,
    required int pricePkr,
    required String category,
    String? subcategory,
    required String province,
    required String district,
    required String area,
    required String description,
    required String phone,
    required bool isNegotiable,
    List<String>? images,
    String? videoUrl,
    int? announcementColor,
  }) {
    if (!_isLoggedIn) {
      return const BackendActionResult(
        success: false,
        errorKey: 'login_required',
      );
    }
    final isAnnouncement = category == 'Announcement';
    if (title.trim().isEmpty ||
        (!isAnnouncement && pricePkr <= 0) ||
        description.trim().isEmpty ||
        phone.trim().isEmpty) {
      return const BackendActionResult(
        success: false,
        errorKey: 'invalid_post_fields',
      );
    }
    final hasValidVideo =
        videoUrl != null && BackendService.isSupportedVideoPath(videoUrl);
    final rawImages = images ??
        ((isAnnouncement || hasValidVideo)
            ? const <String>[]
            : const [AppTheme.onboardingBikeAsset]);
    final validImages = rawImages
        .where(BackendService.isSupportedImagePath)
        .take(BackendService.maxImagesPerPost)
        .toList();
    if (!isAnnouncement && validImages.isEmpty && !hasValidVideo) {
      return const BackendActionResult(
        success: false,
        errorKey: 'invalid_post_images',
      );
    }

    // Auto-approve posts immediately so they appear on Home & Explore for all accounts during testing.
    const status = PostStatus.active;
    _freePostsUsed++;
    final nowMs = DateTime.now().millisecondsSinceEpoch;
    final item = ListingItem(
      id: 'post_$nowMs',
      title: title.trim(),
      pricePkr: pricePkr,
      category: category,
      subcategory: subcategory,
      province: province,
      district: district,
      area: area,
      timeAgo: 'Just now',
      postedLabel: 'Posted Just now',
      description: description.trim(),
      sellerName: _userName,
      sellerPhone: phone.trim(),
      sellerSince: 'Member since 2024',
      images: validImages,
      videoUrl: videoUrl != null && BackendService.isSupportedVideoPath(videoUrl)
          ? videoUrl.trim()
          : null,
      announcementColor: announcementColor,
      ownerId: _userId,
      createdAtMs: nowMs,
      isNegotiable: isNegotiable,
      status: status,
    );
    _listings = [item, ..._listings];
    _persistCustomListings();
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  void _persistCustomListings() {
    final custom = _listings.where((e) => e.id.startsWith('post_')).toList();
    unawaited(_backend.saveCustomListings(custom));
  }

  BackendActionResult markPaymentSubmitted(String id) {
    final item = _listings.where((e) => e.id == id).firstOrNull;
    if (item == null) {
      return const BackendActionResult(success: false, errorKey: 'not_found');
    }
    final auth = _backend.verifyOwnership(
      item: item,
      isLoggedIn: _isLoggedIn,
      currentUserId: _userId,
    );
    if (!auth.success) return auth;
    _listings = _listings
        .map(
          (e) => e.id == id ? e.copyWith(status: PostStatus.pendingApproval) : e,
        )
        .toList();
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  BackendActionResult markAsSold(String id) {
    final item = _listings.where((e) => e.id == id).firstOrNull;
    if (item == null) {
      return const BackendActionResult(success: false, errorKey: 'not_found');
    }
    final auth = _backend.verifyOwnership(
      item: item,
      isLoggedIn: _isLoggedIn,
      currentUserId: _userId,
    );
    if (!auth.success) return auth;
    _listings = _listings
        .map((e) => e.id == id ? e.copyWith(status: PostStatus.sold) : e)
        .toList();
    _persistCustomListings();
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  BackendActionResult updatePost({
    required String id,
    required String title,
    required int pricePkr,
    required String description,
    String? province,
    String? district,
    String? area,
    String? phone,
    bool? isNegotiable,
    List<String>? images,
    String? videoUrl,
    bool clearVideo = false,
    int? announcementColor,
  }) {
    final item = _listings.where((e) => e.id == id).firstOrNull;
    if (item == null) {
      return const BackendActionResult(success: false, errorKey: 'not_found');
    }
    final auth = _backend.verifyOwnership(
      item: item,
      isLoggedIn: _isLoggedIn,
      currentUserId: _userId,
    );
    if (!auth.success) return auth;
    final isAnnouncement = item.category == 'Announcement';
    if (title.trim().isEmpty ||
        (!isAnnouncement && pricePkr <= 0) ||
        description.trim().isEmpty) {
      return const BackendActionResult(
        success: false,
        errorKey: 'invalid_post_fields',
      );
    }
    final nextImages = images
        ?.where(BackendService.isSupportedImagePath)
        .take(BackendService.maxImagesPerPost)
        .toList();
    final nextVideo = clearVideo
        ? null
        : (videoUrl != null && BackendService.isSupportedVideoPath(videoUrl)
            ? videoUrl.trim()
            : item.videoUrl);
    if (!isAnnouncement &&
        nextImages != null &&
        nextImages.isEmpty &&
        nextVideo == null) {
      return const BackendActionResult(
        success: false,
        errorKey: 'invalid_post_images',
      );
    }
    _listings = _listings
        .map(
          (e) => e.id == id
              ? e.copyWith(
                  title: title.trim(),
                  pricePkr: pricePkr,
                  description: description.trim(),
                  province: province?.trim().isNotEmpty == true
                      ? province!.trim()
                      : e.province,
                  district: district?.trim().isNotEmpty == true
                      ? district!.trim()
                      : e.district,
                  area: area?.trim().isNotEmpty == true ? area!.trim() : e.area,
                  sellerPhone: phone?.trim().isNotEmpty == true
                      ? phone!.trim()
                      : e.sellerPhone,
                  isNegotiable: isNegotiable ?? e.isNegotiable,
                  images: nextImages,
                  videoUrl: nextVideo,
                  clearVideo: clearVideo,
                  announcementColor: announcementColor ?? e.announcementColor,
                )
              : e,
        )
        .toList();
    _persistCustomListings();
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  BackendActionResult deletePost(String id) {
    final item = _listings.where((e) => e.id == id).firstOrNull;
    if (item == null) {
      return const BackendActionResult(success: false, errorKey: 'not_found');
    }
    final auth = _backend.verifyOwnership(
      item: item,
      isLoggedIn: _isLoggedIn,
      currentUserId: _userId,
    );
    if (!auth.success) return auth;
    _listings = _listings.where((e) => e.id != id).toList();
    _savedIds.remove(id);
    _recentlyViewedIds.remove(id);
    _persistCustomListings();
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  Future<void> blockUser({
    required String userId,
    required String userName,
  }) async {
    if (userId.isEmpty) return;
    _blockedUsers = {..._blockedUsers, userId: userName};
    await _backend.saveBlockedUsers(_blockedUsers);
    notifyListeners();
  }

  Future<void> unblockUser(String userId) async {
    final next = Map<String, String>.from(_blockedUsers);
    next.remove(userId);
    _blockedUsers = next;
    await _backend.saveBlockedUsers(_blockedUsers);
    notifyListeners();
  }

  Future<BackendActionResult> submitReport({
    required String reportedUserId,
    required String reportedUserName,
    required ReportReason reason,
    required String details,
    required String threadId,
  }) async {
    if (!_isLoggedIn) {
      return const BackendActionResult(
        success: false,
        errorKey: 'login_required',
      );
    }
    final report = UserReport(
      id: 'rep_${DateTime.now().millisecondsSinceEpoch}',
      reporterId: _userId,
      reportedUserId: reportedUserId,
      reportedUserName: reportedUserName,
      reason: reason,
      details: details.trim(),
      threadId: threadId,
      createdAtIso: DateTime.now().toIso8601String(),
    );
    _reports = [report, ..._reports];
    await _backend.saveReports(_reports);
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  BackendActionResult sendMessage(String threadId, String text) {
    if (!_isLoggedIn) {
      return const BackendActionResult(
        success: false,
        errorKey: 'login_required',
      );
    }
    final trimmed = text.trim();
    if (trimmed.isEmpty) {
      return const BackendActionResult(success: false, errorKey: 'empty_message');
    }
    final target = _chats.where((t) => t.id == threadId).firstOrNull;
    if (target != null && _blockedUsers.containsKey(target.effectivePeerId)) {
      return const BackendActionResult(
        success: false,
        errorKey: 'user_is_blocked',
      );
    }
    _chats = _chats.map((thread) {
      if (thread.id != threadId) return thread;
      final updated = [
        ...thread.messages,
        ChatMessage(text: trimmed, time: 'Now', isMe: true),
      ];
      return thread.copyWith(
        lastMessage: trimmed,
        time: 'Now',
        unreadCount: 0,
        messages: updated,
      );
    }).toList();
    notifyListeners();
    return const BackendActionResult(success: true);
  }

  ChatThread openOrCreateChat(ListingItem listing) {
    final existing = _chats.where((c) => c.listing.id == listing.id).firstOrNull;
    if (existing != null) return existing;
    final thread = ChatThread(
      id: 'chat_${listing.id}',
      peerName: listing.sellerName,
      lastMessage: 'Assalam-o-Alaikum, is ${listing.title} still available?',
      time: 'Now',
      unreadCount: 0,
      listing: listing,
      messages: const [],
    );
    _chats = [thread, ..._chats];
    notifyListeners();
    return thread;
  }

  void markAllNotificationsRead() {
    _notifications =
        _notifications.map((n) => n.copyWith(isUnread: false)).toList();
    notifyListeners();
  }

  List<ListingItem> _initialListings() => DummyCatalog.buildInitialListings();

  List<ChatThread> _initialChats() {
    final listings = _initialListings();
    return [
      ChatThread(
        id: 'chat_cg125',
        peerName: 'Tariq Mahmood',
        lastMessage: 'Is the Honda CG 125 still available?',
        time: '10:42 AM',
        unreadCount: 2,
        listing: listings[0],
        messages: const [
          ChatMessage(
            text: 'Assalam-o-Alaikum, is the Honda CG 125 still available?',
            time: '10:38 AM',
            isMe: true,
          ),
          ChatMessage(
            text:
                'Wa-Alaikum-Assalam. Yes, it is available in Lakki City. You can visit after 4 PM to check it.',
            time: '10:40 AM',
            isMe: false,
          ),
          ChatMessage(
            text: 'Thank you! Is the price slightly negotiable on the spot?',
            time: '10:42 AM',
            isMe: true,
          ),
        ],
      ),
      ChatThread(
        id: 'chat_a54',
        peerName: 'Sadia Nawaz',
        lastMessage: 'Yes, box and original charger are included.',
        time: 'Yesterday',
        unreadCount: 0,
        listing: listings[2],
        messages: const [
          ChatMessage(
            text: 'Does it come with original box and charger?',
            time: 'Yesterday',
            isMe: true,
          ),
          ChatMessage(
            text: 'Yes, box and original charger are included.',
            time: 'Yesterday',
            isMe: false,
          ),
        ],
      ),
      ChatThread(
        id: 'chat_tractor',
        peerName: 'Bilal Khan',
        lastMessage: 'You can inspect the tractor in Serai Naurang.',
        time: 'Dec 4',
        unreadCount: 0,
        listing: listings[1],
        messages: const [
          ChatMessage(
            text: 'Where can I inspect the tractor?',
            time: 'Dec 4',
            isMe: true,
          ),
          ChatMessage(
            text: 'You can inspect the tractor in Serai Naurang.',
            time: 'Dec 4',
            isMe: false,
          ),
        ],
      ),
    ];
  }

  List<AppNotification> _initialNotifications() {
    return const [
      AppNotification(
        id: 'n1',
        title: 'New message from Tariq Mahmood',
        body: '"Is the Honda CG 125 still available?"',
        time: '5 mins ago',
        kind: NotificationKind.message,
        isUnread: true,
      ),
      AppNotification(
        id: 'n2',
        title: 'Post approved',
        body:
            'Your listing "Suzuki Alto VXL 2022" is now Active and visible across Pakistan.',
        time: '2 hours ago',
        kind: NotificationKind.approved,
      ),
      AppNotification(
        id: 'n3',
        title: 'Payment confirmed',
        body:
            'Admin verified your Rs. 50 WhatsApp payment for "Massey Ferguson 240 Tractor".',
        time: 'Yesterday',
        kind: NotificationKind.payment,
      ),
      AppNotification(
        id: 'n4',
        title: 'Post rejected',
        body:
            '"Used iPhone 13" needs clearer photos showing the device screen. Edit and resubmit.',
        time: 'Dec 4',
        kind: NotificationKind.rejected,
      ),
      AppNotification(
        id: 'n5',
        title: 'Account updated',
        body: 'Your WhatsApp contact number was updated successfully.',
        time: 'Dec 2',
        kind: NotificationKind.account,
      ),
    ];
  }
}

/// InheritedNotifier wrapper exposing [AppState] to the widget tree.
class AppScope extends InheritedNotifier<AppState> {
  const AppScope({
    super.key,
    required AppState state,
    required super.child,
  }) : super(notifier: state);

  static AppState of(BuildContext context) {
    final scope = context.dependOnInheritedWidgetOfExactType<AppScope>();
    assert(scope != null, 'AppScope not found in widget tree');
    return scope!.notifier!;
  }
}
