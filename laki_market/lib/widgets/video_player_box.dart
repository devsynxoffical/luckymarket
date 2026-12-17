import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';

import '../theme/app_colors.dart';

/// Playable inline video player for local picked files and remote video URLs.
class LakkiVideoPlayerBox extends StatefulWidget {
  const LakkiVideoPlayerBox({
    super.key,
    required this.path,
    this.aspectRatio = 16 / 9,
    this.borderRadius = 14,
  });

  final String path;
  final double aspectRatio;
  final double borderRadius;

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

    return ClipRRect(
      borderRadius: BorderRadius.circular(widget.borderRadius),
      child: Container(
        color: AppColors.black,
        child: AspectRatio(
          aspectRatio: widget.aspectRatio,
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
                                Text(
                                  '${_formatDuration(c.value.position)} / ${_formatDuration(c.value.duration)}',
                                  style: const TextStyle(
                                    color: AppColors.white,
                                    fontSize: 11,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                const Spacer(),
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
    );
  }
}

/// Full-screen video player opened from inline video boxes.
class FullScreenVideoScreen extends StatefulWidget {
  const FullScreenVideoScreen({super.key, required this.path});

  final String path;

  @override
  State<FullScreenVideoScreen> createState() => _FullScreenVideoScreenState();
}

class _FullScreenVideoScreenState extends State<FullScreenVideoScreen> {
  VideoPlayerController? _controller;
  bool _ready = false;
  bool _error = false;

  @override
  void initState() {
    super.initState();
    _init();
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
      if (mounted) setState(() => _ready = true);
    } catch (_) {
      if (mounted) setState(() => _error = true);
    }
  }

  @override
  void dispose() {
    _controller?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = _controller;
    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.black,
        foregroundColor: Colors.white,
        leading: IconButton(
          icon: const Icon(Icons.close),
          onPressed: () => Navigator.of(context).pop(),
        ),
        title: const Text('Video', style: TextStyle(fontSize: 16)),
      ),
      body: Center(
        child: _error
            ? const Text(
                'Unable to play this video.',
                style: TextStyle(color: Colors.white70),
              )
            : (!_ready || c == null)
                ? const CircularProgressIndicator(color: AppColors.primaryGreen)
                : Stack(
                    alignment: Alignment.center,
                    children: [
                      AspectRatio(
                        aspectRatio: c.value.aspectRatio > 0
                            ? c.value.aspectRatio
                            : 16 / 9,
                        child: VideoPlayer(c),
                      ),
                      GestureDetector(
                        onTap: () => c.value.isPlaying ? c.pause() : c.play(),
                        child: Container(
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            color: Colors.black.withValues(alpha: 0.45),
                            shape: BoxShape.circle,
                          ),
                          child: Icon(
                            c.value.isPlaying ? Icons.pause : Icons.play_arrow,
                            color: Colors.white,
                            size: 36,
                          ),
                        ),
                      ),
                    ],
                  ),
      ),
    );
  }
}
