import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:video_player/video_player.dart';

import '../theme/app_colors.dart';
import '../theme/app_theme.dart';

/// Playable inline video player for local picked files and remote video URLs.
class LakkiVideoPlayerBox extends StatefulWidget {
  const LakkiVideoPlayerBox({
    super.key,
    required this.path,
    this.aspectRatio = 16 / 9,
    this.borderRadius = 14,
    this.maxHeight = 340,
    this.allowRotation = true,
  });

  final String path;
  final double aspectRatio;
  final double borderRadius;
  final double maxHeight;
  final bool allowRotation;

  @override
  State<LakkiVideoPlayerBox> createState() => _LakkiVideoPlayerBoxState();
}

class _LakkiVideoPlayerBoxState extends State<LakkiVideoPlayerBox> {
  VideoPlayerController? _controller;
  bool _initialized = false;
  bool _hasError = false;
  bool _isMuted = false;

  @override
  void initState() {
    super.initState();
    _initController();
  }

  @override
  void didUpdateWidget(covariant LakkiVideoPlayerBox oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.path != widget.path) {
      _disposeController();
      _initController();
    }
  }

  void _disposeController() {
    _controller?.removeListener(_onTick);
    _controller?.dispose();
    _controller = null;
    _initialized = false;
    _hasError = false;
  }

  Future<void> _initController() async {
    final source = widget.path.trim();
    if (source.isEmpty) {
      if (mounted) setState(() => _hasError = true);
      return;
    }

    try {
      final isRemote =
          source.startsWith('http://') || source.startsWith('https://');
      final controller = (isRemote || kIsWeb)
          ? VideoPlayerController.networkUrl(Uri.parse(source))
          : VideoPlayerController.file(File(source));

      _controller = controller;
      controller.addListener(_onTick);
      await controller.initialize();
      if (!mounted || _controller != controller) {
        await controller.dispose();
        return;
      }
      setState(() {
        _initialized = true;
        _hasError = false;
      });
    } catch (_) {
      if (mounted) {
        setState(() {
          _initialized = false;
          _hasError = true;
        });
      }
    }
  }

  void _onTick() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _disposeController();
    super.dispose();
  }

  String _formatDuration(Duration d) {
    final totalSeconds = d.inSeconds;
    final mins = totalSeconds ~/ 60;
    final secs = totalSeconds % 60;
    return '$mins:${secs.toString().padLeft(2, '0')}';
  }

  Future<void> _togglePlay() async {
    final c = _controller;
    if (c == null || !_initialized) return;
    if (c.value.isPlaying) {
      await c.pause();
    } else {
      if (c.value.position >= c.value.duration) {
        await c.seekTo(Duration.zero);
      }
      await c.play();
    }
  }

  Future<void> _toggleMute() async {
    final c = _controller;
    if (c == null || !_initialized) return;
    final nextMuted = !_isMuted;
    await c.setVolume(nextMuted ? 0 : 1);
    if (mounted) setState(() => _isMuted = nextMuted);
  }

  @override
  Widget build(BuildContext context) {
    final c = _controller;
    final fileName = widget.path.split(RegExp(r'[/\\]')).last;

    final videoAspect = (_initialized && c != null && c.value.aspectRatio > 0)
        ? c.value.aspectRatio
        : widget.aspectRatio;
    final outerAspect = videoAspect >= 1.0 ? videoAspect : widget.aspectRatio;

    return ClipRRect(
      borderRadius: BorderRadius.circular(widget.borderRadius),
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: widget.maxHeight),
        child: Container(
          width: double.infinity,
          color: AppColors.black,
          child: AspectRatio(
            aspectRatio: outerAspect,
            child: _hasError || !_initialized || c == null
              ? Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: [
                        AppColors.charcoal,
                        AppColors.primaryGreen.withValues(alpha: 0.45),
                      ],
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                    ),
                  ),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(
                        _hasError
                            ? Icons.videocam_outlined
                            : Icons.play_circle_outline,
                        size: 42,
                        color: AppColors.white,
                      ),
                      const SizedBox(height: 8),
                      Text(
                        _hasError ? fileName : 'Loading video...',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: AppColors.white,
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                )
              : Stack(
                  alignment: Alignment.center,
                  children: [
                    Center(
                      child: AspectRatio(
                        aspectRatio: c.value.aspectRatio > 0
                            ? c.value.aspectRatio
                            : widget.aspectRatio,
                        child: VideoPlayer(c),
                      ),
                    ),
                    GestureDetector(
                      onTap: _togglePlay,
                      behavior: HitTestBehavior.opaque,
                      child: AnimatedOpacity(
                        opacity: c.value.isPlaying ? 0.0 : 1.0,
                        duration: const Duration(milliseconds: 180),
                        child: Container(
                          width: 54,
                          height: 54,
                          decoration: BoxDecoration(
                            color: AppColors.black.withValues(alpha: 0.65),
                            shape: BoxShape.circle,
                          ),
                          child: Icon(
                            c.value.isPlaying ? Icons.pause : Icons.play_arrow,
                            color: AppColors.white,
                            size: 32,
                          ),
                        ),
                      ),
                    ),
                    Positioned(
                      left: 0,
                      right: 0,
                      bottom: 0,
                      child: Container(
                        padding: const EdgeInsets.fromLTRB(10, 6, 10, 6),
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.bottomCenter,
                            end: Alignment.topCenter,
                            colors: [
                              AppColors.black.withValues(alpha: 0.78),
                              Colors.transparent,
                            ],
                          ),
                        ),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            VideoProgressIndicator(
                              c,
                              allowScrubbing: true,
                              colors: const VideoProgressColors(
                                playedColor: AppColors.primaryGreen,
                                bufferedColor: Colors.white38,
                                backgroundColor: Colors.white12,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Row(
                              children: [
                                InkWell(
                                  onTap: _togglePlay,
                                  child: Icon(
                                    c.value.isPlaying
                                        ? Icons.pause
                                        : Icons.play_arrow,
                                    color: AppColors.white,
                                    size: 20,
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    '${_formatDuration(c.value.position)} / ${_formatDuration(c.value.duration)}',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      color: AppColors.white,
                                      fontSize: 11,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ),
                                InkWell(
                                  onTap: _toggleMute,
                                  child: Icon(
                                    _isMuted
                                        ? Icons.volume_off
                                        : Icons.volume_up,
                                    color: AppColors.white,
                                    size: 18,
                                  ),
                                ),
                                const SizedBox(width: 10),
                                InkWell(
                                  onTap: () {
                                    Navigator.of(context).push(
                                      MaterialPageRoute<void>(
                                        builder: (_) => FullScreenVideoScreen(
                                          path: widget.path,
                                          allowRotation: widget.allowRotation,
                                        ),
                                      ),
                                    );
                                  },
                                  child: const Icon(
                                    Icons.fullscreen_rounded,
                                    color: AppColors.white,
                                    size: 22,
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
        ),
      ),
      ),
    );
  }
}

/// Full-screen video player opened from inline video boxes.
class FullScreenVideoScreen extends StatefulWidget {
  const FullScreenVideoScreen({
    super.key,
    required this.path,
    this.allowRotation = true,
  });

  final String path;
  final bool allowRotation;

  @override
  State<FullScreenVideoScreen> createState() => _FullScreenVideoScreenState();
}

class _FullScreenVideoScreenState extends State<FullScreenVideoScreen> {
  VideoPlayerController? _controller;
  bool _ready = false;
  bool _error = false;
  bool _isLandscape = false;
  bool _isMuted = false;
  bool _showControls = true;
  SystemUiOverlayStyle? _restoreStyle;

  @override
  void initState() {
    super.initState();
    // Hide only the top Android status bar during full-screen video while
    // keeping the bottom system navigation bar intact.
    SystemChrome.setEnabledSystemUIMode(
      SystemUiMode.manual,
      overlays: const [SystemUiOverlay.bottom],
    );
    _init();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _restoreStyle = AppTheme.systemUiOverlayStyleFor(context);
    AppTheme.applyNativeSystemBars(
      const SystemUiOverlayStyle(
        statusBarColor: Colors.black,
        statusBarIconBrightness: Brightness.light,
        statusBarBrightness: Brightness.dark,
        systemNavigationBarColor: Colors.black,
        systemNavigationBarDividerColor: Colors.black,
        systemNavigationBarIconBrightness: Brightness.light,
      ),
    );
  }

  Future<void> _init() async {
    try {
      final ctrl = widget.path.startsWith('http')
          ? VideoPlayerController.networkUrl(Uri.parse(widget.path))
          : (!kIsWeb && File(widget.path).existsSync())
              ? VideoPlayerController.file(File(widget.path))
              : null;
      if (ctrl == null) {
        if (mounted) setState(() => _error = true);
        return;
      }
      _controller = ctrl;
      await ctrl.initialize();
      await ctrl.play();
      ctrl.addListener(() {
        if (mounted) setState(() {});
      });
      if (mounted) {
        setState(() => _ready = true);
        // Auto-orient landscape only on published ads when rotation is enabled.
        if (widget.allowRotation && ctrl.value.aspectRatio > 1.15) {
          _setLandscape(true);
        }
      }
    } catch (_) {
      if (mounted) setState(() => _error = true);
    }
  }

  Future<void> _setLandscape(bool landscape) async {
    _isLandscape = landscape;
    if (landscape) {
      await SystemChrome.setPreferredOrientations([
        DeviceOrientation.landscapeLeft,
        DeviceOrientation.landscapeRight,
      ]);
    } else {
      await SystemChrome.setPreferredOrientations([
        DeviceOrientation.portraitUp,
      ]);
    }
    if (mounted) setState(() {});
  }

  void _toggleOrientation() => _setLandscape(!_isLandscape);

  Future<void> _toggleMute() async {
    final c = _controller;
    if (c == null || !_ready) return;
    final next = !_isMuted;
    await c.setVolume(next ? 0 : 1);
    if (mounted) setState(() => _isMuted = next);
  }

  String _formatDuration(Duration d) {
    final mins = d.inMinutes.remainder(60).toString().padLeft(2, '0');
    final secs = d.inSeconds.remainder(60).toString().padLeft(2, '0');
    return '$mins:$secs';
  }

  @override
  void dispose() {
    if (widget.allowRotation) {
      SystemChrome.setPreferredOrientations(DeviceOrientation.values);
    }
    SystemChrome.setEnabledSystemUIMode(
      SystemUiMode.manual,
      overlays: SystemUiOverlay.values,
    );
    if (_restoreStyle != null) {
      AppTheme.applyNativeSystemBars(_restoreStyle!);
    }
    _controller?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = _controller;
    final videoW = (c != null && c.value.size.width > 0)
        ? c.value.size.width
        : 16.0;
    final videoH = (c != null && c.value.size.height > 0)
        ? c.value.size.height
        : 9.0;

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: const SystemUiOverlayStyle(
        statusBarColor: Colors.black,
        statusBarIconBrightness: Brightness.light,
        statusBarBrightness: Brightness.dark,
        systemNavigationBarColor: Colors.black,
        systemNavigationBarDividerColor: Colors.black,
        systemNavigationBarIconBrightness: Brightness.light,
      ),
      child: Scaffold(
        backgroundColor: Colors.black,
      extendBodyBehindAppBar: true,
      appBar: _showControls
          ? AppBar(
              backgroundColor: Colors.black.withValues(alpha: 0.45),
              elevation: 0,
              foregroundColor: Colors.white,
              leading: IconButton(
                icon: const Icon(Icons.close),
                onPressed: () => Navigator.of(context).pop(),
              ),
              title: const Text('Video', style: TextStyle(fontSize: 16)),
              actions: [
                if (widget.allowRotation)
                  IconButton(
                    tooltip: _isLandscape ? 'Portrait' : 'Rotate to Landscape',
                    icon: const Icon(Icons.screen_rotation_rounded),
                    onPressed: _toggleOrientation,
                  ),
              ],
            )
          : null,
      body: GestureDetector(
        onTap: () => setState(() => _showControls = !_showControls),
        behavior: HitTestBehavior.opaque,
        child: SizedBox.expand(
          child: _error
              ? const Center(
                  child: Text(
                    'Unable to play this video.',
                    style: TextStyle(color: Colors.white70),
                  ),
                )
              : (!_ready || c == null)
                  ? const Center(
                      child: CircularProgressIndicator(
                        color: AppColors.primaryGreen,
                      ),
                    )
                  : Stack(
                      alignment: Alignment.center,
                      children: [
                        SizedBox.expand(
                          child: FittedBox(
                            fit: BoxFit.contain,
                            child: SizedBox(
                              width: videoW,
                              height: videoH,
                              child: VideoPlayer(c),
                            ),
                          ),
                        ),
                        if (_showControls)
                          GestureDetector(
                            onTap: () => c.value.isPlaying
                                ? c.pause()
                                : c.play(),
                            child: Container(
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: Colors.black.withValues(alpha: 0.55),
                                shape: BoxShape.circle,
                              ),
                              child: Icon(
                                c.value.isPlaying
                                    ? Icons.pause
                                    : Icons.play_arrow,
                                color: Colors.white,
                                size: 38,
                              ),
                            ),
                          ),
                        if (_showControls)
                          Positioned(
                            left: 0,
                            right: 0,
                            bottom: 0,
                            child: SafeArea(
                              top: false,
                              child: Container(
                                padding: const EdgeInsets.fromLTRB(
                                    16, 10, 16, 14),
                                decoration: BoxDecoration(
                                  gradient: LinearGradient(
                                    begin: Alignment.bottomCenter,
                                    end: Alignment.topCenter,
                                    colors: [
                                      Colors.black.withValues(alpha: 0.8),
                                      Colors.transparent,
                                    ],
                                  ),
                                ),
                                child: Column(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    VideoProgressIndicator(
                                      c,
                                      allowScrubbing: true,
                                      colors: const VideoProgressColors(
                                        playedColor: AppColors.primaryGreen,
                                        bufferedColor: Colors.white38,
                                        backgroundColor: Colors.white12,
                                      ),
                                    ),
                                    const SizedBox(height: 8),
                                    Row(
                                      children: [
                                        IconButton(
                                          padding: EdgeInsets.zero,
                                          constraints: const BoxConstraints(),
                                          onPressed: () => c.value.isPlaying
                                              ? c.pause()
                                              : c.play(),
                                          icon: Icon(
                                            c.value.isPlaying
                                                ? Icons.pause
                                                : Icons.play_arrow,
                                            color: Colors.white,
                                          ),
                                        ),
                                        const SizedBox(width: 12),
                                        Text(
                                          '${_formatDuration(c.value.position)} / ${_formatDuration(c.value.duration)}',
                                          style: const TextStyle(
                                            color: Colors.white,
                                            fontSize: 12,
                                            fontWeight: FontWeight.w600,
                                          ),
                                        ),
                                        const Spacer(),
                                        IconButton(
                                          padding: EdgeInsets.zero,
                                          constraints: const BoxConstraints(),
                                          onPressed: _toggleMute,
                                          icon: Icon(
                                            _isMuted
                                                ? Icons.volume_off
                                                : Icons.volume_up,
                                            color: Colors.white,
                                          ),
                                        ),
                                        if (widget.allowRotation) ...[
                                          const SizedBox(width: 14),
                                          IconButton(
                                            padding: EdgeInsets.zero,
                                            constraints: const BoxConstraints(),
                                            tooltip: 'Rotate',
                                            onPressed: _toggleOrientation,
                                            icon: const Icon(
                                              Icons.screen_rotation_rounded,
                                              color: Colors.white,
                                            ),
                                          ),
                                        ],
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                      ],
                    ),
        ),
      ),
      ),
    );
  }
}
