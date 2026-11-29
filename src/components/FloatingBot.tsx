import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import * as THREE from 'three';
import { Send, X, Trash2, Bot } from 'lucide-react';
import { useApp } from '../data/store';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  isError?: boolean;
}

const STARTER_PROMPTS = ['Projects?', 'Tech stack?', 'About Jeet?'];

const INITIAL_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'model',
  text: "Hi! Ask me about Jeet Patel's projects, skills, or how to reach him.",
};

export const FloatingBot: React.FC = () => {
  const { projects } = useApp();
  const containerRef = useRef<HTMLDivElement>(null);
  const botTriggerRef = useRef<HTMLButtonElement>(null);
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [expression, setExpression] = useState('( ^ _ ^ )');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);

  const liveProjectContext = useMemo(() => {
    return projects
      .filter((p) => p.selected !== false)
      .slice(0, 12)
      .map((p, idx) => {
        const specs = p.detailedOverview || p.description || '';
        const tags = (p.tags || []).slice(0, 5).join(', ');
        return `${idx + 1}. ${p.title} (${p.category}${p.language ? `, ${p.language}` : ''}): ${specs}${tags ? ` [${tags}]` : ''}`;
      })
      .join('\n');
  }, [projects]);

  const droneGroupRef = useRef<THREE.Group | null>(null);
  const droneRingsRef = useRef<THREE.Group | null>(null);
  const eyeTexRef = useRef<THREE.CanvasTexture | null>(null);
  const eyeCanvasRef = useRef<HTMLCanvasElement | null>(null);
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
  }, [messages, isChatOpen, isSending]);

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

  useEffect(() => {
    return () => abortControllerRef.current?.abort();
  }, []);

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
    const mount = canvasMountRef.current;
    if (!mount) return;

    const width = 104;
    const height = 104;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 20);
    camera.position.set(0, 0, 2.35);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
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

    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.02, 16, 48),
      new THREE.MeshBasicMaterial({ color: 0xdfff00 })
    );
    ringsGroup.add(ring1);

    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.016, 16, 48),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff })
    );
    ring2.rotation.x = Math.PI / 3;
    ringsGroup.add(ring2);

    const botLight = new THREE.PointLight(0xffffff, 0.35, 1.8);
    botLight.position.set(0, -0.25, 0);
    droneGroup.add(botLight);

    let frameId = 0;
    const startTime = performance.now();
    let lastTime = startTime;

    const tick = () => {
      const now = performance.now();
      const delta = Math.min((now - lastTime) / 1000, 0.05);
      const elapsedTime = (now - startTime) / 1000;
      lastTime = now;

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

      renderer.render(scene, camera);
      frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      cancelAnimationFrame(frameId);
      renderer.dispose();
      droneCore.geometry.dispose();
      eyeMesh.geometry.dispose();
      ring1.geometry.dispose();
      ring2.geometry.dispose();
      eyeTex.dispose();
      if (renderer.domElement && mount.contains(renderer.domElement)) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [drawFace]);

  useEffect(() => {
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
      drawFace(expression, pupilX, pupilY);
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [expression, drawFace]);

  const handleBotClick = useCallback(() => {
    isSpinningRef.current = Math.PI * 2;
    currentFaceIdxRef.current = (currentFaceIdxRef.current + 1) % expressions.length;
    setExpression(expressions[currentFaceIdxRef.current]);
    setIsChatOpen((prev) => !prev);
  }, [expressions]);

  const sendMessage = useCallback(
    async (textOverride?: string) => {
      const text = (textOverride ?? inputText).trim();
      if (!text || isSending) return;

      if (!textOverride) setInputText('');

      const userMsg: ChatMessage = {
        id: `usr-${Date.now()}`,
        role: 'user',
        text,
      };

      const historyPayload = [...messages.filter((m) => m.id !== 'welcome' && !m.isError), userMsg].map(
        (m) => ({ role: m.role, text: m.text })
      );

      setMessages((prev) => [...prev, userMsg]);
      setIsSending(true);
      setExpression('( •̀ ω •́ )✧');

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: historyPayload,
            projectContext: liveProjectContext,
          }),
          signal: controller.signal,
        });

        const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };

        if (!res.ok || !data.reply) {
          throw new Error(data.error || `Request failed (${res.status})`);
        }

        setMessages((prev) => [
          ...prev,
          { id: `bot-${Date.now()}`, role: 'model', text: data.reply! },
        ]);
        setExpression('( ◕ ‿ ◕ )');
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return;
        const msg = err instanceof Error ? err.message : 'Unable to get a response right now.';
        setMessages((prev) => [
          ...prev,
          { id: `err-${Date.now()}`, role: 'model', text: msg, isError: true },
        ]);
        setExpression('( ⊙ o ⊙ )');
      } finally {
        setIsSending(false);
        abortControllerRef.current = null;
      }
    },
    [inputText, isSending, messages, liveProjectContext]
  );

  const handleClearChat = () => {
    abortControllerRef.current?.abort();
    setIsSending(false);
    setMessages([INITIAL_MESSAGE]);
  };

  return (
    <div
      ref={containerRef}
      className="fixed top-20 sm:top-22 right-3 sm:right-8 z-[45] select-none flex flex-col items-end"
    >
      {/* Simple 3D Interactive Bot Trigger */}
      <button
        ref={botTriggerRef}
        type="button"
        onClick={handleBotClick}
        aria-label={isChatOpen ? 'Close Chat' : 'Open Chat'}
        title={isChatOpen ? 'Close chat' : 'Chat with KineticBot'}
        className="relative w-[104px] h-[104px] cursor-pointer flex items-center justify-center transition-transform hover:scale-105 active:scale-95 bg-transparent border-none p-0 focus:outline-none"
      >
        <div ref={canvasMountRef} className="w-full h-full pointer-events-none" />
      </button>

      {/* Clean, Minimal Chat Window */}
      {isChatOpen && (
        <div
          className="mt-2 w-[calc(100vw-1.5rem)] sm:w-[336px] max-h-[min(65vh,430px)] bg-[#101213]/95 border border-[#dfff00]/35 rounded-sm shadow-[0_20px_50px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden backdrop-blur-xl select-text"
        >
          {/* Header */}
          <div className="px-3.5 py-2.5 border-b border-white/10 bg-[#151819] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-[#dfff00]" />
              <span className="font-technical text-[11px] font-bold text-white uppercase tracking-wider">
                KINETIC BOT
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#dfff00]" />
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleClearChat}
                title="Clear chat"
                className="p-1.5 text-neutral-400 hover:text-white hover:bg-white/10 rounded-xs transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsChatOpen(false)}
                title="Close chat"
                className="p-1.5 text-neutral-400 hover:text-[#dfff00] hover:bg-white/10 rounded-xs transition-colors cursor-pointer"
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
                  className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] px-3 py-2 rounded-xs text-xs leading-relaxed whitespace-pre-wrap break-words ${
                      isUser
                        ? 'bg-[#dfff00] text-[#121414] font-medium'
                        : msg.isError
                        ? 'bg-rose-950/50 border border-rose-500/40 text-rose-200'
                        : 'bg-[#181b1c] border border-white/10 text-neutral-200'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              );
            })}

            {isSending && (
              <div className="flex justify-start">
                <div className="px-3 py-2 rounded-xs bg-[#181b1c] border border-white/10 text-neutral-400 font-technical text-[10px]">
                  Thinking...
                </div>
              </div>
            )}
          </div>

          {/* Quick Starter Chips on Fresh Chat */}
          {messages.length <= 1 && !isSending && (
            <div className="px-3 pb-2 flex flex-wrap gap-1.5 shrink-0">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  className="text-[10px] font-technical px-2 py-1 bg-[#181b1c] hover:bg-[#222628] border border-white/10 hover:border-[#dfff00]/50 text-neutral-300 hover:text-[#dfff00] rounded-xs transition-colors cursor-pointer"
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
            className="p-2.5 border-t border-white/10 bg-[#141718] flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Ask a question..."
              disabled={isSending}
              className="flex-1 bg-[#1b1e20] border border-white/15 focus:border-[#dfff00]/60 rounded-xs px-3 py-1.5 text-xs text-white placeholder:text-neutral-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isSending || !inputText.trim()}
              aria-label="Send message"
              className="p-2 bg-[#dfff00] text-[#121414] hover:bg-[#ccee00] disabled:opacity-40 disabled:pointer-events-none rounded-xs transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
