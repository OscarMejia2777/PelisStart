import React from 'react';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

interface Props {
  width?: number;
  height?: number;
}

export const SantaSleighSvg = React.memo(function SantaSleighSvg({ width = 360, height = 110 }: Props) {
  return (
    <Svg viewBox="0 0 860 250" width={width} height={height} fill="none">
      <Defs>
        <LinearGradient id="sleighRed" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#ff3b3b" />
          <Stop offset="48%" stopColor="#dc2626" />
          <Stop offset="100%" stopColor="#7f1d1d" />
        </LinearGradient>
        <LinearGradient id="sleighInside" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#5c0b0b" />
          <Stop offset="100%" stopColor="#991b1b" />
        </LinearGradient>
        <LinearGradient id="goldShine" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#fef9c3" />
          <Stop offset="30%" stopColor="#facc15" />
          <Stop offset="70%" stopColor="#d97706" />
          <Stop offset="100%" stopColor="#fef08a" />
        </LinearGradient>
        <LinearGradient id="sackGrad" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#b91c1c" />
          <Stop offset="55%" stopColor="#7f1d1d" />
          <Stop offset="100%" stopColor="#450a0a" />
        </LinearGradient>
        <LinearGradient id="santaCoat" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#ef4444" />
          <Stop offset="65%" stopColor="#b91c1c" />
          <Stop offset="100%" stopColor="#7f1d1d" />
        </LinearGradient>
        <RadialGradient id="santaFace" cx="45%" cy="40%" r="60%">
          <Stop offset="0%" stopColor="#ffe4d6" />
          <Stop offset="70%" stopColor="#f7bfa3" />
          <Stop offset="100%" stopColor="#e2997a" />
        </RadialGradient>
        <LinearGradient id="beardGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#ffffff" />
          <Stop offset="75%" stopColor="#f1f5f9" />
          <Stop offset="100%" stopColor="#cbd5e1" />
        </LinearGradient>
        <LinearGradient id="giftBlue" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#38bdf8" />
          <Stop offset="100%" stopColor="#1d4ed8" />
        </LinearGradient>
        <LinearGradient id="giftGreen" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#4ade80" />
          <Stop offset="100%" stopColor="#15803d" />
        </LinearGradient>
        <LinearGradient id="giftPurple" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#c084fc" />
          <Stop offset="100%" stopColor="#7e22ce" />
        </LinearGradient>
        <LinearGradient id="giftPink" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#f472b6" />
          <Stop offset="100%" stopColor="#be185d" />
        </LinearGradient>
        <LinearGradient id="giftGold" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#fde047" />
          <Stop offset="100%" stopColor="#ca8a04" />
        </LinearGradient>
        <LinearGradient id="furFront" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#d4844a" />
          <Stop offset="50%" stopColor="#a85726" />
          <Stop offset="100%" stopColor="#6e3312" />
        </LinearGradient>
        <LinearGradient id="bellyFront" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#fef3c7" />
          <Stop offset="100%" stopColor="#e5b982" />
        </LinearGradient>
        <LinearGradient id="antlerGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#e7c39a" />
          <Stop offset="100%" stopColor="#7c4a27" />
        </LinearGradient>
        <LinearGradient id="reinGlow" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0%" stopColor="#fef08a" />
          <Stop offset="50%" stopColor="#f59e0b" />
          <Stop offset="100%" stopColor="#fde047" />
        </LinearGradient>
      </Defs>

      {/* Riendas traseras y luz mágica */}
      <G opacity={0.8}>
        <Path d="M236 122 Q 330 144, 424 115" stroke="url(#reinGlow)" strokeWidth={2} strokeLinecap="round" />
        <Path d="M236 122 Q 410 150, 566 105" stroke="url(#reinGlow)" strokeWidth={2} strokeLinecap="round" />
        <Path d="M236 122 Q 490 152, 708 93" stroke="url(#reinGlow)" strokeWidth={2} strokeLinecap="round" />
      </G>

      {/* Reno 1 (Medio) */}
      <G transform="translate(420, 70) scale(0.98)">
        <Path d="M22 52 L10 74 L2 86" stroke="#5e2b0f" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Path d="M62 52 L76 68 L84 82" stroke="#5e2b0f" strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Path d="M12 44 C2 38, 0 48, 9 50 Z" fill="url(#bellyFront)" />
        <Path d="M12 46 C18 32, 46 32, 60 36 C68 28, 72 18, 78 14 C86 12, 92 18, 95 23 C96 28, 90 32, 81 32 C76 42, 72 54, 58 58 C42 62, 20 60, 12 46 Z" fill="url(#furFront)" />
        <Path d="M24 55 C38 59, 58 57, 68 48 C74 42, 78 33, 81 28 C76 30, 70 39, 64 46 C52 53, 36 54, 24 55 Z" fill="url(#bellyFront)" opacity={0.92} />
        <G stroke="url(#antlerGrad)" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <Path d="M77 14 C72 4, 64 -4, 56 -6 M68 2 L68 -8" />
          <Path d="M81 13 C80 2, 76 -8, 69 -12 M78 0 L86 -6" />
        </G>
        <Path d="M75 17 C68 12, 63 16, 68 21 Z" fill="url(#furFront)" />
        <Circle cx={84} cy={21} r={2.2} fill="#0f172a" />
        <Circle cx={84.7} cy={20.2} r={0.8} fill="#ffffff" />
        <Path d="M62 34 C66 44, 63 54, 54 57" stroke="#16a34a" strokeWidth={5} strokeLinecap="round" fill="none" />
        <Circle cx={63} cy={40} r={2.8} fill="url(#goldShine)" />
        <Circle cx={61} cy={48} r={2.8} fill="url(#goldShine)" />
        <Path d="M24 52 L14 72 L4 88" stroke="url(#furFront)" strokeWidth={6.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Path d="M60 52 L74 64 L85 78" stroke="url(#furFront)" strokeWidth={6.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Circle cx={95} cy={24} r={3} fill="#1c1917" />
      </G>

      {/* Reno 2 (Delantero - Rodolfo el Reno con nariz roja brillante) */}
      <G transform="translate(600, 52) scale(1.08)">
        <Path d="M22 52 L10 74 L2 86" stroke="#5e2b0f" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Path d="M62 52 L76 68 L84 82" stroke="#5e2b0f" strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Path d="M12 44 C2 38, 0 48, 9 50 Z" fill="url(#bellyFront)" />
        <Path d="M12 46 C18 32, 46 32, 60 36 C68 28, 72 18, 78 14 C86 12, 92 18, 95 23 C96 28, 90 32, 81 32 C76 42, 72 54, 58 58 C42 62, 20 60, 12 46 Z" fill="url(#furFront)" />
        <Path d="M24 55 C38 59, 58 57, 68 48 C74 42, 78 33, 81 28 C76 30, 70 39, 64 46 C52 53, 36 54, 24 55 Z" fill="url(#bellyFront)" opacity={0.92} />
        <G stroke="url(#antlerGrad)" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <Path d="M77 14 C72 4, 64 -4, 56 -6 M68 2 L68 -8 M62 -2 L54 2" />
          <Path d="M81 13 C80 2, 76 -8, 69 -12 M78 0 L86 -6 M74 -6 L76 -15" />
        </G>
        <Path d="M75 17 C68 12, 63 16, 68 21 Z" fill="url(#furFront)" />
        <Circle cx={84} cy={21} r={2.2} fill="#0f172a" />
        <Circle cx={84.7} cy={20.2} r={0.8} fill="#ffffff" />
        <Path d="M62 34 C66 44, 63 54, 54 57" stroke="#dc2626" strokeWidth={5} strokeLinecap="round" fill="none" />
        <Circle cx={63} cy={40} r={2.8} fill="url(#goldShine)" />
        <Circle cx={61} cy={48} r={2.8} fill="url(#goldShine)" />
        <Path d="M24 52 L14 72 L4 88" stroke="url(#furFront)" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Path d="M60 52 L74 64 L85 78" stroke="url(#furFront)" strokeWidth={6.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />

        {/* Nariz Roja Brillante de Rodolfo */}
        <Circle cx={96} cy={24} r={14} fill="#ef4444" opacity={0.35} />
        <Circle cx={96} cy={24} r={6} fill="#ff1e1e" />
        <Circle cx={94.5} cy={22.5} r={2} fill="#ffffff" opacity={0.9} />
        <Line x1={96} y1={10} x2={96} y2={15} stroke="#fef08a" strokeWidth={1.5} strokeLinecap="round" />
        <Line x1={96} y1={33} x2={96} y2={38} stroke="#fef08a" strokeWidth={1.5} strokeLinecap="round" />
        <Line x1={82} y1={24} x2={87} y2={24} stroke="#fef08a" strokeWidth={1.5} strokeLinecap="round" />
        <Line x1={105} y1={24} x2={110} y2={24} stroke="#fef08a" strokeWidth={1.5} strokeLinecap="round" />
      </G>

      {/* Trineo de Santa con regalos */}
      <G>
        {/* Patines dorados traseros */}
        <Path
          d="M52 214 L232 214 C258 214, 274 198, 270 180 C268 171, 257 167, 250 174 C245 179, 249 187, 256 186"
          stroke="#b45309"
          strokeWidth={5.5}
          strokeLinecap="round"
          fill="none"
        />
        <Path d="M98 188 L88 214 M192 188 L184 214" stroke="#b45309" strokeWidth={4.5} strokeLinecap="round" />
        <Path
          d="M58 118 C75 110, 128 112, 160 128 L234 126 C248 126, 258 138, 250 156 L225 186 L92 186 Z"
          fill="url(#sleighInside)"
        />

        {/* Saco de regalos de Santa */}
        <Path
          d="M62 128 C44 102, 54 68, 86 64 C118 60, 146 78, 146 116 L136 154 L70 150 Z"
          fill="url(#sackGrad)"
          stroke="#450a0a"
          strokeWidth={1.5}
        />
        <Path d="M62 84 Q96 96, 134 86" stroke="#f59e0b" strokeWidth={3} strokeLinecap="round" opacity={0.85} />

        {/* Cajas de Regalos */}
        <G transform="translate(76, 58) rotate(-10)">
          <Rect x={0} y={0} width={28} height={28} rx={4} fill="url(#giftPurple)" stroke="#581c87" strokeWidth={1} />
          <Rect x={11} y={0} width={6} height={28} fill="#f472b6" />
          <Rect x={0} y={11} width={28} height={6} fill="#f472b6" />
        </G>
        <G transform="translate(102, 44) rotate(6)">
          <Rect x={0} y={0} width={32} height={32} rx={4} fill="url(#giftGold)" stroke="#a16207" strokeWidth={1} />
          <Rect x={13} y={0} width={6} height={32} fill="#dc2626" />
          <Rect x={0} y={13} width={32} height={6} fill="#dc2626" />
        </G>
        <G transform="translate(128, 56) rotate(16)">
          <Rect x={0} y={0} width={26} height={26} rx={4} fill="url(#giftGreen)" stroke="#14532d" strokeWidth={1} />
          <Rect x={10} y={0} width={6} height={26} fill="#facc15" />
          <Rect x={0} y={10} width={26} height={6} fill="#facc15" />
        </G>
        <G transform="translate(86, 76) rotate(-5)">
          <Rect x={0} y={0} width={30} height={26} rx={4} fill="url(#giftBlue)" stroke="#1e3a8a" strokeWidth={1} />
          <Rect x={12} y={0} width={6} height={26} fill="#fde047" />
          <Rect x={0} y={10} width={30} height={6} fill="#fde047" />
        </G>

        {/* Santa Claus */}
        <G>
          {/* Brazo saludando */}
          <Path d="M202 108 C218 96, 228 80, 234 66" stroke="url(#santaCoat)" strokeWidth={17} strokeLinecap="round" />
          <Ellipse cx={233} cy={69} rx={9} ry={5.5} transform="rotate(-24 233 69)" fill="#f8fafc" />
          <Circle cx={238} cy={58} r={8.5} fill="#dc2626" />
          <Circle cx={231} cy={57} r={4} fill="#dc2626" />

          {/* Cuerpo y abrigo */}
          <Path d="M150 156 C146 116, 166 96, 192 98 C214 100, 224 124, 218 158 Z" fill="url(#santaCoat)" />
          <Path d="M188 108 L194 156" stroke="#f8fafc" strokeWidth={7} strokeLinecap="round" />
          <Path d="M152 138 Q186 147, 218 139" stroke="#111827" strokeWidth={10} strokeLinecap="round" />
          <Rect x={184} y={133} width={16} height={14} rx={3} fill="none" stroke="url(#goldShine)" strokeWidth={3.5} />

          {/* Cabeza y rostro de Santa */}
          <Circle cx={188} cy={80} r={19} fill="url(#santaFace)" />
          <Ellipse cx={181} cy={83} rx={4.2} ry={2.6} fill="#fb7185" opacity={0.65} />
          <Ellipse cx={199} cy={82} rx={4.2} ry={2.6} fill="#fb7185" opacity={0.65} />
          <Path d="M181 75 Q184 71, 187 75" stroke="#1e293b" strokeWidth={2} strokeLinecap="round" fill="none" />
          <Path d="M194 74 Q197 70, 200 74" stroke="#1e293b" strokeWidth={2} strokeLinecap="round" fill="none" />
          <Circle cx={191} cy={80} r={3.4} fill="#f43f5e" opacity={0.8} />

          {/* Barba frondosa y bigote */}
          <Path
            d="M168 82 C164 104, 174 124, 192 125 C210 124, 218 106, 211 84 C205 90, 196 92, 190 90 C182 92, 174 88, 168 82 Z"
            fill="url(#beardGrad)"
          />
          <Path
            d="M190 84 C182 81, 172 86, 173 91 C179 93, 186 90, 191 86 C196 90, 203 92, 209 89 C210 84, 200 80, 190 84 Z"
            fill="#ffffff"
          />

          {/* Gorro Navideño con pompón */}
          <Path d="M168 72 C170 50, 194 46, 207 65 Z" fill="url(#santaCoat)" />
          <Path d="M174 58 C156 54, 146 66, 148 78" stroke="#dc2626" strokeWidth={11} strokeLinecap="round" fill="none" />
          <Circle cx={146} cy={80} r={7.5} fill="#ffffff" />
          <Rect x={164} y={63} width={46} height={10} rx={5} transform="rotate(-6 187 68)" fill="#ffffff" />

          {/* Brazo sujetando riendas */}
          <Path d="M174 114 C186 124, 206 126, 224 122" stroke="url(#santaCoat)" strokeWidth={15} strokeLinecap="round" />
          <Ellipse cx={222} cy={122} rx={5} ry={8} fill="#f8fafc" />
          <Circle cx={231} cy={122} r={7.5} fill="#dc2626" />
        </G>

        {/* Carrocería del Trineo Rojo y Adornos Dorados */}
        <Path
          d="M44 124 C60 112, 84 120, 96 142 C110 166, 134 166, 166 154 C194 144, 218 118, 242 120 C262 122, 270 144, 256 164 C242 184, 212 192, 166 192 L106 192 C74 192, 54 174, 46 146 C42 136, 40 128, 44 124 Z"
          fill="url(#sleighRed)"
          stroke="url(#goldShine)"
          strokeWidth={3.5}
        />
        <Path
          d="M44 124 C56 112, 82 118, 96 142 C110 166, 136 166, 166 154 C194 144, 218 118, 242 120 C254 121, 261 130, 256 140"
          stroke="url(#goldShine)"
          strokeWidth={4.5}
          strokeLinecap="round"
          fill="none"
        />
        <Path d="M98 190 L88 220 M152 192 L144 220 M206 188 L198 220" stroke="url(#goldShine)" strokeWidth={5} strokeLinecap="round" />
        <Path
          d="M40 220 L238 220 C272 220, 290 198, 284 174 C280 160, 264 156, 256 166 C250 174, 257 185, 267 182"
          stroke="url(#goldShine)"
          strokeWidth={6.5}
          strokeLinecap="round"
          fill="none"
        />
        <Path d="M52 218 L232 218" stroke="#fefce8" strokeWidth={1.6} strokeLinecap="round" opacity={0.85} />
      </G>

      {/* Riendas delanteras */}
      <G opacity={0.9}>
        <Path d="M234 123 Q 338 156, 444 136" stroke="url(#reinGlow)" strokeWidth={2.4} strokeLinecap="round" />
        <Path d="M234 123 Q 422 164, 588 124" stroke="url(#reinGlow)" strokeWidth={2.2} strokeLinecap="round" />
      </G>
    </Svg>
  );
});
