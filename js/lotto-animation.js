import { getBallColorClass, getBallGradient } from './supabase-client.js';

/**
 * 로또 추첨기 캔버스 + 당첨 공 공개 애니메이션 컨트롤러
 */
export class LottoMachine {
  constructor({ canvas, overlayEl, ballEl, roundEl, statusEl }) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.overlayEl = overlayEl;
    this.ballEl = ballEl;
    this.roundEl = roundEl;
    this.statusEl = statusEl;

    this.balls = [];
    this.rafId = null;
    this.isSpinning = false;
    this.spinTimer = null;
    this.minNum = 1;
    this.maxNum = 100;

    this.initBalls(1, 100);
    this.drawIdleFrame();
  }

  initBalls(minNum = 1, maxNum = 100) {
    this.minNum = minNum;
    this.maxNum = maxNum;
    this.balls = [];
    const total = Math.min(28, Math.max(12, maxNum - minNum + 1));
    const step = Math.max(1, Math.floor((maxNum - minNum + 1) / total));

    for (let i = 0; i < total; i++) {
      const num = minNum + ((i * step) % (maxNum - minNum + 1));
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.random() * 65;
      this.balls.push({
        num,
        x: 160 + Math.cos(angle) * dist,
        y: 120 + Math.sin(angle) * dist,
        vx: (Math.random() - 0.5) * 3,
        vy: (Math.random() - 0.5) * 3,
        r: 14,
        grad: getBallGradient(num),
      });
    }
  }

  resizeCanvas() {
    if (!this.canvas) return;
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(rect.width);
    const h = 230;
    if (this.canvas.width !== w * dpr || this.canvas.height !== h * dpr) {
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
      this.canvas.style.width = `${w}px`;
      this.canvas.style.height = `${h}px`;
      if (this.ctx) {
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }
    return { w, h };
  }

  drawScene(speedMultiplier = 1) {
    if (!this.ctx || !this.canvas) return;
    const size = this.resizeCanvas() || { w: 320, h: 230 };
    const { w, h } = size;
    const ctx = this.ctx;
    const cx = w / 2;
    const cy = h / 2;
    const chamberR = Math.min(w, h) * 0.43;

    ctx.clearRect(0, 0, w, h);

    // 유리 드럼 외곽 글로우
    const bgGrad = ctx.createRadialGradient(cx, cy - 20, chamberR * 0.1, cx, cy, chamberR);
    bgGrad.addColorStop(0, 'rgba(51, 65, 85, 0.45)');
    bgGrad.addColorStop(0.85, 'rgba(15, 23, 42, 0.8)');
    bgGrad.addColorStop(1, 'rgba(99, 102, 241, 0.35)');

    ctx.beginPath();
    ctx.arc(cx, cy, chamberR, 0, Math.PI * 2);
    ctx.fillStyle = bgGrad;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.stroke();

    // 공 물리 업데이트 및 렌더링
    for (const b of this.balls) {
      if (this.isSpinning) {
        // 공기 바람 효과 (회전 + 상향 난류)
        b.vy += 0.18;
        const dx = b.x - cx;
        const dy = b.y - cy;
        b.vx += (-dy * 0.008 + (Math.random() - 0.5) * 1.4) * speedMultiplier;
        b.vy += (dx * 0.008 - 0.25 + (Math.random() - 0.5) * 1.4) * speedMultiplier;

        const maxV = 9.5 * speedMultiplier;
        const v = Math.hypot(b.vx, b.vy);
        if (v > maxV) {
          b.vx = (b.vx / v) * maxV;
          b.vy = (b.vy / v) * maxV;
        }
      } else {
        // 대기 상태: 아래쪽에 잔잔히 머무름
        b.vy += 0.25;
        b.vx *= 0.96;
        b.vy *= 0.96;
      }

      b.x += b.vx;
      b.y += b.vy;

      // 원형 드럼 충돌 처리
      const dx = b.x - cx;
      const dy = b.y - cy;
      const dist = Math.hypot(dx, dy);
      const maxDist = chamberR - b.r - 3;
      if (dist > maxDist && dist > 0) {
        const nx = dx / dist;
        const ny = dy / dist;
        b.x = cx + nx * maxDist;
        b.y = cy + ny * maxDist;
        const dot = b.vx * nx + b.vy * ny;
        b.vx = (b.vx - 2 * dot * nx) * 0.88;
        b.vy = (b.vy - 2 * dot * ny) * 0.88;
        if (this.isSpinning && ny > 0.3) {
          b.vy -= 2.8; // 바닥 공기 분사
        }
      }

      // 공 그리기
      const ballGrad = ctx.createRadialGradient(b.x - 4, b.y - 4, 2, b.x, b.y, b.r);
      ballGrad.addColorStop(0, '#ffffff');
      ballGrad.addColorStop(0.25, b.grad[0]);
      ballGrad.addColorStop(1, b.grad[1]);

      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = ballGrad;
      ctx.fill();

      // 번호 텍스트
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px Pretendard, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(b.num), b.x, b.y + 0.5);
    }

    // 유리 하이라이트
    ctx.beginPath();
    ctx.arc(cx - chamberR * 0.28, cy - chamberR * 0.28, chamberR * 0.45, Math.PI * 1.05, Math.PI * 1.55);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  drawIdleFrame() {
    this.stopLoop();
    this.isSpinning = false;
    // 초기 위치 중앙 정렬
    const size = this.resizeCanvas() || { w: 320, h: 230 };
    this.balls.forEach((b, idx) => {
      b.x = size.w / 2 + ((idx % 7) - 3) * 18;
      b.y = size.h / 2 + 25 + Math.floor(idx / 7) * 10;
    });
    this.drawScene(0.5);
  }

  stopLoop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.spinTimer) {
      clearTimeout(this.spinTimer);
      this.spinTimer = null;
    }
  }

  /**
   * 추첨 애니메이션 실행 후 당첨 번호 공개
   */
  playDraw({ drawnNumber, round, durationMs = 2800, onReveal }) {
    this.stopLoop();
    this.isSpinning = true;

    if (this.overlayEl) {
      this.overlayEl.classList.add('hidden');
    }
    if (this.statusEl) {
      this.statusEl.textContent = `${round}회차 행운의 공을 섞고 있습니다...`;
    }

    const tick = () => {
      this.drawScene(1.25);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);

    this.spinTimer = setTimeout(() => {
      this.isSpinning = false;
      this.revealBall(drawnNumber, round);
      if (typeof onReveal === 'function') onReveal();
    }, durationMs);
  }

  revealBall(drawnNumber, round) {
    if (this.ballEl && this.overlayEl) {
      this.ballEl.className = `lotto-ball winner-ring ball-pop-reveal w-24 h-24 text-4xl ${getBallColorClass(drawnNumber)}`;
      this.ballEl.textContent = String(drawnNumber);
      if (this.roundEl) {
        this.roundEl.textContent = `제 ${round}회 당첨 번호`;
      }
      this.overlayEl.classList.remove('hidden');
    }

    if (this.statusEl) {
      this.statusEl.textContent = `제 ${round}회 추첨 결과: ${drawnNumber}번 당첨!`;
    }

    // 폭죽 효과 (canvas-confetti 로드 시)
    if (typeof window.confetti === 'function') {
      try {
        window.confetti({
          particleCount: 70,
          spread: 65,
          origin: { y: 0.6 },
        });
      } catch {
        // 무시
      }
    }
  }

  resetToIdle() {
    this.stopLoop();
    if (this.overlayEl) {
      this.overlayEl.classList.add('hidden');
    }
    if (this.statusEl) {
      this.statusEl.textContent = '추첨 대기 중입니다.';
    }
    this.drawIdleFrame();
  }
}
