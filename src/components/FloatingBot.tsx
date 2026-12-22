import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as THREE from 'three';
import { Send, X, Trash2, Bot } from 'lucide-react';
import { useApp } from '../data/store';
import { AssistantAction, ConversationContext, generateLocalPortfolioReply } from '../utils/portfolioAssistant';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  actions?: AssistantAction[];
  followUps?: string[];
}

const STARTER_PROMPTS = ['Projects?', 'Tech stack?', 'About Jeet?', 'Contact?'];

const INITIAL_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'model',
  text: "Hi! I'm Fides. Ask me about Jeet Patel's projects, skills, or how to reach him.",
  followUps: STARTER_PROMPTS,
};

export const FloatingBot: React.FC = () => {
  const { projects, config, setIsContactOpen, theme } = useApp();
  const containerRef = useRef<HTMLDivElement>(null);
  const botTriggerRef = useRef<HTMLButtonElement>(null);
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [expression, setExpression] = useState('( ^ _ ^ )');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [inputText, setInputText] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [conversationContext, setConversationContext] = useState<ConversationContext>({});

  const droneGroupRef = useRef<THREE.Group | null>(null);
  const droneRingsRef = useRef<THREE.Group | null>(null);
  const ring1MatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const ring2MatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const eyeTexRef = useRef<THREE.CanvasTexture | null>(null);
  const eyeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(theme);
  const expressionRef = useRef(expression);
  const targetRotationRef = useRef({ x: 0, y: 0 });
  const eyeOffsetRef = useRef({ x: 0, y: 0 });
  const isSpinningRef = useRef(0);

  const expressions = useRef([
    '( ^ _ ^ )',
    '( •̀ ω •́ )✧',
    '( ◕ ‿ ◕ )',
    '( ⌐■_■ )',
    '( > ‿ < )',
  ]).current;

  const currentFaceIdxRef = useRef(0);

  useEffect(() => {
    const interval = setInterval(() => {
      currentFaceIdxRef.current = (currentFaceIdxRef.current + 1) % expressions.length;
      setExpression(expressions[currentFaceIdxRef.current]);
    }, 4200);

    return () => clearInterval(interval);
  }, [expressions]);

  // Keep chat scrolled cleanly inside its own container without moving page scroll
  useEffect(() => {
    if (isChatOpen && threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [messages, isChatOpen]);

  useEffect(() => {
    if (!isChatOpen) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 80);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsChatOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isChatOpen]);

  const drawFace = useCallback((faceText: string, offsetX = 0, offsetY = 0) => {
    const canvas = eyeCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0a0d0e';
    ctx.fillRect(0, 0, 256, 160);

    ctx.strokeStyle = 'rgba(0, 240, 255, 0.12)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 160; y += 8) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }

    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 244, 148);

    ctx.fillStyle = '#dfff00';
    ctx.font = 'bold 44px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(faceText, 128 + offsetX, 80 + offsetY);

    if (eyeTexRef.current) {
      eyeTexRef.current.needsUpdate = true;
    }
  }, []);

  useEffect(() => {
    themeRef.current = theme;
    if (ring1MatRef.current) ring1MatRef.current.color.set('#dfff00');
    if (ring2MatRef.current) ring2MatRef.current.color.set('#00e5ff');
    drawFace(expressionRef.current, eyeOffsetRef.current.x, eyeOffsetRef.current.y);
  }, [theme, drawFace]);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    let cancelled = false;
    let cleanupInner: (() => void) | undefined;

    const initTimer = window.setTimeout(() => {
      if (cancelled) return;

      const width = 104;
      const height = 104;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 20);
    camera.position.set(0, 0, 2.35);

    let isSoftwareGl = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (probeGl) {
        const dbg = probeGl.getExtension('WEBGL_debug_renderer_info');
        const info = dbg ? String(probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
        isSoftwareGl = /swiftshader|llvmpipe|software/i.test(info);
        probeGl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    } catch {
      isSoftwareGl = false;
    }

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: !isSoftwareGl, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    mount.appendChild(renderer.domElement);

    const ambientLight = new THREE.AmbientLight(0xffffff, 1.2);
    scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0xfff5ea, 1.4);
    dirLight1.position.set(2, 3, 2);
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0x7dd3fc, 0.6);
    dirLight2.position.set(-2, -1, 1.5);
    scene.add(dirLight2);

    const droneGroup = new THREE.Group();
    droneGroupRef.current = droneGroup;
    scene.add(droneGroup);

    const droneCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.4, 32, 32),
      new THREE.MeshStandardMaterial({ color: 0x181c20, roughness: 0.42, metalness: 0.35 })
    );
    droneGroup.add(droneCore);

    const antennaStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.16, 12),
      new THREE.MeshStandardMaterial({ color: 0x24282c, roughness: 0.3, metalness: 0.8 })
    );
    antennaStem.position.set(0, 0.44, 0);
    droneGroup.add(antennaStem);

    const antennaBead = new THREE.Mesh(
      new THREE.SphereGeometry(0.038, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.4 })
    );
    antennaBead.position.set(0, 0.52, 0);
    droneGroup.add(antennaBead);

    const thrusterMat = new THREE.MeshStandardMaterial({ color: 0x202428, roughness: 0.4, metalness: 0.5 });
    const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.08, 16), thrusterMat);
    earL.rotation.z = Math.PI / 2;
    earL.position.set(-0.41, 0.02, 0);
    droneGroup.add(earL);

    const earR = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.08, 16), thrusterMat);
    earR.rotation.z = Math.PI / 2;
    earR.position.set(0.41, 0.02, 0);
    droneGroup.add(earR);

    const eyeCanvas = document.createElement('canvas');
    eyeCanvas.width = 256;
    eyeCanvas.height = 160;
    eyeCanvasRef.current = eyeCanvas;
    drawFace('( ^ _ ^ )');

    const eyeTex = new THREE.CanvasTexture(eyeCanvas);
    eyeTex.colorSpace = THREE.SRGBColorSpace;
    eyeTexRef.current = eyeTex;

    const eyeMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.44, 0.28),
      new THREE.MeshBasicMaterial({ map: eyeTex })
    );
    eyeMesh.position.set(0, 0.04, 0.402);
    droneGroup.add(eyeMesh);

    const ringsGroup = new THREE.Group();
    droneRingsRef.current = ringsGroup;
    droneGroup.add(ringsGroup);

    const ring1Mat = new THREE.MeshBasicMaterial({ color: 0xdfff00 });
    ring1MatRef.current = ring1Mat;
    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.02, 16, 48),
      ring1Mat
    );
    ringsGroup.add(ring1);

    const ring2Mat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    ring2MatRef.current = ring2Mat;
    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.016, 16, 48),
      ring2Mat
    );
    ring2.rotation.x = Math.PI / 3;
    ringsGroup.add(ring2);

    const botLight = new THREE.PointLight(0xffffff, 0.35, 1.8);
    botLight.position.set(0, -0.25, 0);
    droneGroup.add(botLight);

    const gl = renderer.getContext();
    let frameId = 0;
    let disposed = false;
    let isTimer = false;
    const startTime = performance.now();
    let lastTime = startTime;

    const scheduleNext = () => {
      if (disposed || document.hidden) return;
      if (isSoftwareGl && typeof (gl as WebGL2RenderingContext).fenceSync === 'function') {
        const gl2 = gl as WebGL2RenderingContext;
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        const poll = () => {
          if (disposed) {
            if (sync) gl2.deleteSync(sync);
            return;
          }
          if (!sync || gl2.getSyncParameter(sync, gl2.SYNC_STATUS) === gl2.SIGNALED) {
            if (sync) gl2.deleteSync(sync);
            isTimer = true;
            frameId = window.setTimeout(() => {
              isTimer = false;
              tick();
            }, 34);
          } else {
            isTimer = true;
            frameId = window.setTimeout(poll, 16);
          }
        };
        gl2.flush();
        isTimer = true;
        frameId = window.setTimeout(poll, 16);
      } else {
        isTimer = false;
        frameId = requestAnimationFrame(tick);
      }
    };

    let lastDrawnX = 999;
    let lastDrawnY = 999;
    let lastDrawnExpr = '';
    let lastRenderTime = 0;

    const tick = () => {
      if (disposed || document.hidden) return;
      const now = performance.now();
      const delta = Math.min((now - lastTime) / 1000, 0.05);
      const elapsedTime = (now - startTime) / 1000;
      lastTime = now;

      // Keep 3D bot animating continuously even while scrolling
      ringsGroup.rotation.x += delta * 1.6;
      ringsGroup.rotation.y += delta * 2.2;
      droneGroup.position.y = Math.sin(elapsedTime * 2.4) * 0.04;

      droneGroup.rotation.x = THREE.MathUtils.damp(droneGroup.rotation.x, targetRotationRef.current.x, 10.0, delta);
      droneGroup.rotation.y = THREE.MathUtils.damp(droneGroup.rotation.y, targetRotationRef.current.y, 10.0, delta);

      if (isSpinningRef.current > 0) {
        const spinStep = Math.min(isSpinningRef.current, delta * 18);
        droneGroup.rotation.z += spinStep;
        isSpinningRef.current -= spinStep;
      } else {
        droneGroup.rotation.z = THREE.MathUtils.damp(droneGroup.rotation.z, 0, 10.0, delta);
      }

      if (!isSoftwareGl || now - lastRenderTime >= 34) {
        lastRenderTime = now;
        const rx = Math.round(eyeOffsetRef.current.x);
        const ry = Math.round(eyeOffsetRef.current.y);
        if (rx !== lastDrawnX || ry !== lastDrawnY || expressionRef.current !== lastDrawnExpr) {
          lastDrawnX = rx;
          lastDrawnY = ry;
          lastDrawnExpr = expressionRef.current;
          drawFace(lastDrawnExpr, rx, ry);
        }
        renderer.render(scene, camera);
      }
      scheduleNext();
    };

    const handleVisibility = () => {
      if (!document.hidden && !disposed) {
        lastTime = performance.now();
        if (isTimer) clearTimeout(frameId);
        else cancelAnimationFrame(frameId);
        tick();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    tick();

      cleanupInner = () => {
        disposed = true;
        document.removeEventListener('visibilitychange', handleVisibility);
        if (isTimer) clearTimeout(frameId);
        else cancelAnimationFrame(frameId);
        renderer.dispose();
        droneCore.geometry.dispose();
        (droneCore.material as THREE.Material).dispose();
        antennaStem.geometry.dispose();
        (antennaStem.material as THREE.Material).dispose();
        antennaBead.geometry.dispose();
        (antennaBead.material as THREE.Material).dispose();
        earL.geometry.dispose();
        earR.geometry.dispose();
        thrusterMat.dispose();
        eyeMesh.geometry.dispose();
        (eyeMesh.material as THREE.Material).dispose();
        ring1.geometry.dispose();
        ring1Mat.dispose();
        ring2.geometry.dispose();
        ring2Mat.dispose();
        eyeTex.dispose();
        if (renderer.domElement && mount.contains(renderer.domElement)) {
          mount.removeChild(renderer.domElement);
        }
      };
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(initTimer);
      cleanupInner?.();
    };
  }, [drawFace]);

  useEffect(() => {
    expressionRef.current = expression;
    drawFace(expression, eyeOffsetRef.current.x, eyeOffsetRef.current.y);
  }, [expression, drawFace]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const anchor = botTriggerRef.current;
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);

      const rotY = Math.max(-0.35, Math.min(0.35, (dx / window.innerWidth) * 1.5));
      const rotX = Math.max(-0.3, Math.min(0.3, (dy / window.innerHeight) * 1.4));
      targetRotationRef.current = { x: rotX, y: rotY };

      const pupilX = Math.max(-10, Math.min(10, (dx / window.innerWidth) * 24));
      const pupilY = Math.max(-8, Math.min(8, (dy / window.innerHeight) * 20));
      eyeOffsetRef.current = { x: pupilX, y: pupilY };
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  const handleBotClick = useCallback(() => {
    isSpinningRef.current = Math.PI * 2;
    currentFaceIdxRef.current = (currentFaceIdxRef.current + 1) % expressions.length;
    setExpression(expressions[currentFaceIdxRef.current]);
    setIsChatOpen((prev) => !prev);
  }, [expressions]);

  const handleActionClick = useCallback(
    (action: AssistantAction) => {
      if (action.type === 'contact') {
        setIsContactOpen(true);
      } else if (action.type === 'scroll' && action.targetId) {
        document.getElementById(action.targetId)?.scrollIntoView({ behavior: 'smooth' });
      }
    },
    [setIsContactOpen]
  );

  const sendMessage = useCallback(
    (textOverride?: string) => {
      const text = (textOverride ?? inputText).trim();
      if (!text) return;

      if (!textOverride) setInputText('');

      const userMsg: ChatMessage = {
        id: `usr-${Date.now()}`,
        role: 'user',
        text,
      };

      const reply = generateLocalPortfolioReply(text, projects, config, conversationContext);
      if (reply.contextUpdate) {
        setConversationContext((prev) => ({ ...prev, ...reply.contextUpdate }));
      }
      setMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: `bot-${Date.now()}`,
          role: 'model',
          text: reply.text,
          actions: reply.actions,
          followUps: reply.followUps,
        },
      ]);
      setExpression('( ◕ ‿ ◕ )');
    },
    [inputText, projects, config, conversationContext]
  );

  const handleClearChat = () => {
    setMessages([INITIAL_MESSAGE]);
    setConversationContext({});
  };

  const activeFollowUps = messages[messages.length - 1]?.followUps || STARTER_PROMPTS;

  return (
    <div
      ref={containerRef}
      className="fixed top-16 sm:top-22 right-2 sm:right-8 z-[45] select-none flex flex-col items-end"
    >
      {/* Simple 3D Interactive Bot Trigger */}
      <button
        ref={botTriggerRef}
        type="button"
        onClick={handleBotClick}
        aria-label={isChatOpen ? 'Close Chat' : 'Open Chat'}
        title={isChatOpen ? 'Close chat' : 'Chat with Fides'}
        className="relative w-[76px] h-[76px] sm:w-[96px] sm:h-[96px] md:w-[104px] md:h-[104px] cursor-pointer flex items-center justify-center transition-transform hover:scale-105 active:scale-95 bg-transparent border-none p-0 focus:outline-none"
      >
        <div ref={canvasMountRef} className="w-full h-full pointer-events-none" />
      </button>

      {/* Clean, Minimal Chat Window (Follows Light / Dark Theme) */}
      {isChatOpen && (
        <div
          className="mt-2 w-[calc(100vw-1rem)] sm:w-[348px] max-h-[min(65dvh,440px)] bg-[#F9FBE5] dark:bg-[#101213] border border-[#121414]/20 dark:border-[#dfff00]/35 rounded-sm shadow-[0_20px_50px_rgba(18,20,20,0.22)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden select-text transition-colors"
        >
          {/* Header */}
          <div className="px-3.5 py-2.5 border-b border-[#121414]/12 dark:border-white/10 bg-[#eef1d2] dark:bg-[#151819] flex items-center justify-between shrink-0 gap-2">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-[#00A8BA] dark:text-[#dfff00]" />
              <span className="font-technical text-[11px] font-bold text-[#121414] dark:text-white uppercase tracking-wider">
                FIDES
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#00A8BA] dark:bg-[#dfff00]" />
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleClearChat}
                title="Clear chat"
                className="p-1.5 text-[#454a4a] hover:text-[#121414] hover:bg-[#121414]/8 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-white/10 rounded-xs transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsChatOpen(false)}
                title="Close chat"
                className="p-1.5 text-[#454a4a] hover:text-[#00A8BA] hover:bg-[#121414]/8 dark:text-neutral-400 dark:hover:text-[#dfff00] dark:hover:bg-white/10 rounded-xs transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Thread */}
          <div
            ref={threadRef}
            className="flex-1 overflow-y-auto p-3 space-y-2.5 min-h-[180px]"
          >
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} gap-1.5`}
                >
                  <div
                    className={`max-w-[85%] px-3 py-2 rounded-xs text-xs leading-relaxed whitespace-pre-wrap break-words ${
                      isUser
                        ? 'bg-[#121414] text-[#dfff00] dark:bg-[#dfff00] dark:text-[#121414] font-medium'
                        : 'bg-white border border-[#121414]/12 text-[#1f2424] dark:bg-[#181b1c] dark:border-white/10 dark:text-neutral-200'
                    }`}
                  >
                    {msg.text}
                  </div>
                  {!isUser && msg.actions && msg.actions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 max-w-[88%]">
                      {msg.actions.map((action, idx) =>
                        action.type === 'link' && action.url ? (
                          <a
                            key={`${msg.id}-act-${idx}`}
                            href={action.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[10px] font-technical px-2 py-1 bg-[#eef1d2] hover:bg-[#121414] border border-[#121414]/20 text-[#007a87] hover:text-[#dfff00] dark:bg-[#141718] dark:hover:bg-[#dfff00] dark:border-[#dfff00]/30 dark:text-[#dfff00] dark:hover:text-[#121414] rounded-xs transition-colors"
                          >
                            {action.label} ↗
                          </a>
                        ) : (
                          <button
                            key={`${msg.id}-act-${idx}`}
                            type="button"
                            onClick={() => handleActionClick(action)}
                            className="text-[10px] font-technical px-2 py-1 bg-[#eef1d2] hover:bg-[#121414] border border-[#121414]/20 text-[#007a87] hover:text-[#dfff00] dark:bg-[#141718] dark:hover:bg-[#dfff00] dark:border-[#dfff00]/30 dark:text-[#dfff00] dark:hover:text-[#121414] rounded-xs transition-colors cursor-pointer"
                          >
                            {action.label}
                          </button>
                        )
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Dynamic Follow-up & Starter Chips */}
          {activeFollowUps.length > 0 && (
            <div className="px-3 pb-2 flex flex-wrap gap-1.5 shrink-0">
              {activeFollowUps.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  className="text-[10px] font-technical px-2 py-1 bg-white hover:bg-[#eef1d2] border border-[#121414]/15 hover:border-[#00A8BA] text-[#2F3535] hover:text-[#007a87] dark:bg-[#181b1c] dark:hover:bg-[#222628] dark:border-white/10 dark:hover:border-[#dfff00]/50 dark:text-neutral-300 dark:hover:text-[#dfff00] rounded-xs transition-colors cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          {/* Simple Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-2.5 border-t border-[#121414]/12 dark:border-white/10 bg-[#eef1d2] dark:bg-[#141718] flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Ask Fides..."
              className="flex-1 bg-white dark:bg-[#1b1e20] border border-[#121414]/20 dark:border-white/15 focus:border-[#00A8BA] dark:focus:border-[#dfff00]/60 rounded-xs px-3 py-1.5 text-xs text-[#121414] dark:text-white placeholder:text-[#666b6b] dark:placeholder:text-neutral-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!inputText.trim()}
              aria-label="Send message"
              className="p-2 bg-[#dfff00] text-[#121414] border border-[#121414]/25 dark:border-transparent hover:bg-[#ccee00] disabled:opacity-40 disabled:pointer-events-none rounded-xs transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
