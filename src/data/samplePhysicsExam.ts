import { VsatExam } from '../types/exam';

export const SAMPLE_PHYSICS_EXAM: VsatExam = {
  id: 'vsat-ly-2026-de-01',
  subject: 'ly',
  title: 'Đề thi thử V-SAT Vật lý 2026 — Đề chuẩn số 01',
  code: 'VSAT-L01',
  source: 'Cấu trúc 4 phần chuẩn mới (25 câu · 150 điểm)',
  durationMinutes: 60,
  createdAt: '2026-03-16T08:00:00.000Z',
  isCustom: false,
  part1: [
    {
      id: 'ly-p1-q1',
      number: 1,
      topic: 'Nội năng và Định luật I Nhiệt động lực học',
      prompt:
        'Người ta truyền cho một khối khí trong xi-lanh nhiệt lượng $Q = 120\\text{ J}$. Khí nở ra đẩy pít-tông thực hiện một công có độ lớn $80\\text{ J}$. Xét tính đúng sai của các mệnh đề sau:',
      statements: [
        { id: 'a', text: 'Theo quy ước dấu, nhiệt lượng khí nhận vào là $Q = +120\\text{ J}$.', isTrue: true },
        { id: 'b', text: 'Theo quy ước dấu, công trong biểu thức $\\Delta U = A + Q$ có giá trị $A = +80\\text{ J}$.', isTrue: false },
        { id: 'c', text: 'Độ biến thiên nội năng của khối khí là $\\Delta U = 40\\text{ J}$.', isTrue: true },
        { id: 'd', text: 'Nội năng của khối khí tăng thêm so với trạng thái ban đầu.', isTrue: true },
      ],
      explanation:
        'Khí nhận nhiệt nên $Q = +120\\text{ J}$; khí thực hiện công nên $A = -80\\text{ J}$ (b sai). Theo định luật I nhiệt động lực học: $\\Delta U = A + Q = -80 + 120 = +40\\text{ J} > 0$, nội năng tăng.',
    },
    {
      id: 'ly-p1-q2',
      number: 2,
      topic: 'Nhiệt dung riêng & Nhiệt nóng chảy',
      prompt:
        'Đun nóng $2\\text{ kg}$ nước từ nhiệt độ $20^\\circ\\text{C}$ lên $100^\\circ\\text{C}$ bằng ấm điện có công suất $2100\\text{ W}$ với hiệu suất $80\\%$. Biết nhiệt dung riêng của nước là $c = 4200\\text{ J/(kg}\\cdot\\text{K)}$.',
      statements: [
        { id: 'a', text: 'Nhiệt lượng có ích nước thu vào là $672\\text{ kJ}$.', isTrue: true },
        { id: 'b', text: 'Nhiệt lượng toàn phần ấm điện tỏa ra là $840\\text{ kJ}$.', isTrue: true },
        { id: 'c', text: 'Thời gian đun sôi lượng nước trên bằng $320\\text{ giây}$.', isTrue: false },
        { id: 'd', text: 'Nếu tăng hiệu suất ấm lên $100\\%$ thì thời gian đun giảm đi $80\\text{ giây}$.', isTrue: true },
      ],
      explanation:
        'Nhiệt lượng có ích $Q_i = m c \\Delta t = 2 \\cdot 4200 \\cdot 80 = 672\\,000\\text{ J} = 672\\text{ kJ}$. Nhiệt lượng toàn phần $Q_{tp} = \\frac{672}{0{,}8} = 840\\text{ kJ}$. Thời gian đun $t = \\frac{840\\,000}{2100} = 400\\text{ s}$ (c sai). Nếu $H = 100\\%$ thì $t\' = 320\\text{ s}$, giảm $80\\text{ s}$.',
    },
    {
      id: 'ly-p1-q3',
      number: 3,
      topic: 'Định luật Boyle & Quá trình đẳng nhiệt',
      prompt:
        'Một lượng khí lý tưởng có thể tích $V_1 = 6\\text{ lít}$ ở áp suất $p_1 = 1{,}5\\text{ atm}$. Nén đẳng nhiệt khối khí đến thể tích $V_2 = 2\\text{ lít}$.',
      statements: [
        { id: 'a', text: 'Trong quá trình đẳng nhiệt, áp suất tỉ lệ nghịch với thể tích của khối khí.', isTrue: true },
        { id: 'b', text: 'Áp suất của khối khí ở trạng thái sau là $p_2 = 4{,}5\\text{ atm}$.', isTrue: true },
        { id: 'c', text: 'Đường đẳng nhiệt trong hệ tọa độ $(p, V)$ là một đoạn thẳng đi qua gốc tọa độ.', isTrue: false },
        { id: 'd', text: 'Nội năng của khối khí lý tưởng không thay đổi trong suốt quá trình nén đẳng nhiệt.', isTrue: true },
      ],
      explanation:
        'Theo định luật Boyle: $p_1 V_1 = p_2 V_2 \\Rightarrow p_2 = \\frac{1{,}5 \\cdot 6}{2} = 4{,}5\\text{ atm}$. Trong hệ $(p, V)$, đường đẳng nhiệt là đường hypebol (c sai). Nội năng khí lý tưởng chỉ phụ thuộc nhiệt độ nên không đổi.',
    },
    {
      id: 'ly-p1-q4',
      number: 4,
      topic: 'Phương trình trạng thái khí lý tưởng',
      prompt:
        'Một bình kín dung tích $10\\text{ lít}$ chứa $0{,}5\\text{ mol}$ khí lý tưởng ở nhiệt độ $27^\\circ\\text{C}$. Lấy hằng số khí $R = 8{,}31\\text{ J/(mol}\\cdot\\text{K)}$.',
      statements: [
        { id: 'a', text: 'Nhiệt độ tuyệt đối của khối khí trong bình là $T = 300\\text{ K}$.', isTrue: true },
        { id: 'b', text: 'Áp suất của khối khí trong bình xấp xỉ $1{,}2465 \\times 10^5\\text{ Pa}$.', isTrue: true },
        { id: 'c', text: 'Nếu đun nóng đẳng tích lên $327^\\circ\\text{C}$ thì áp suất khí tăng gấp đôi.', isTrue: true },
        { id: 'd', text: 'Động năng tịnh tiến trung bình của phân tử khí phụ thuộc vào khối lượng mol của khí.', isTrue: false },
      ],
      explanation:
        '$T_1 = 27 + 273 = 300\\text{ K}$; $p = \\frac{nRT}{V} = \\frac{0{,}5 \\cdot 8{,}31 \\cdot 300}{0{,}01} = 1{,}2465 \\times 10^5\\text{ Pa}$. Ở $327^\\circ\\text{C}$ có $T_2 = 600\\text{ K} = 2T_1$ nên áp suất tăng gấp đôi. Động năng tịnh tiến trung bình $E_d = \\frac{3}{2}kT$ chỉ phụ thuộc $T$ (d sai).',
    },
    {
      id: 'ly-p1-q5',
      number: 5,
      topic: 'Lực từ tác dụng lên dây dẫn mang dòng điện',
      prompt:
        'Một đoạn dây dẫn thẳng dài $l = 0{,}5\\text{ m}$ mang dòng điện $I = 4\\text{ A}$ đặt trong từ trường đều có cảm ứng từ $B = 0{,}2\\text{ T}$, hợp với vectơ cảm ứng từ góc $\\alpha = 30^\\circ$.',
      statements: [
        { id: 'a', text: 'Lực từ tác dụng lên đoạn dây có phương vuông góc với mặt phẳng chứa dây dẫn và vectơ $\\vec{B}$.', isTrue: true },
        { id: 'b', text: 'Độ lớn lực từ tác dụng lên đoạn dây bằng $0{,}2\\text{ N}$.', isTrue: true },
        { id: 'c', text: 'Nếu đặt dây dẫn song song với đường sức từ thì lực từ đạt giá trị cực đại.', isTrue: false },
        { id: 'd', text: 'Khi đổi chiều dòng điện và giữ nguyên $\\vec{B}$, lực từ đổi chiều ngược lại.', isTrue: true },
      ],
      explanation:
        '$F = B I l \\sin\\alpha = 0{,}2 \\cdot 4 \\cdot 0{,}5 \\cdot \\sin 30^\\circ = 0{,}2\\text{ N}$. Khi dây song song $\\vec{B}$ thì $\\alpha = 0^\\circ \\Rightarrow F = 0$ (c sai).',
    },
    {
      id: 'ly-p1-q6',
      number: 6,
      topic: 'Cảm ứng điện từ — Định luật Faraday',
      prompt:
        'Một khung dây phẳng diện tích $S = 200\\text{ cm}^2$ gồm $N = 100$ vòng dây đặt vuông góc với cảm ứng từ đều $\\vec{B}$. Trong thời gian $\\Delta t = 0{,}1\\text{ s}$, cảm ứng từ tăng đều từ $0{,}1\\text{ T}$ lên $0{,}5\\text{ T}$.',
      statements: [
        { id: 'a', text: 'Diện tích mỗi vòng dây là $S = 0{,}02\\text{ m}^2$.', isTrue: true },
        { id: 'b', text: 'Độ biến thiên từ thông qua khung dây là $\\Delta \\Phi = 0{,}8\\text{ Wb}$.', isTrue: true },
        { id: 'c', text: 'Suất điện động cảm ứng xuất hiện trong khung có độ lớn bằng $8\\text{ V}$.', isTrue: true },
        { id: 'd', text: 'Nếu khung dây có điện trở $R = 4\\ \\Omega$ thì cường độ dòng điện cảm ứng bằng $4\\text{ A}$.', isTrue: false },
      ],
      explanation:
        '$\\Delta \\Phi = N S \\Delta B = 100 \\cdot 0{,}02 \\cdot (0{,}5 - 0{,}1) = 0{,}8\\text{ Wb}$. Độ lớn suất điện động $|e_c| = \\frac{\\Delta \\Phi}{\\Delta t} = \\frac{0{,}8}{0{,}1} = 8\\text{ V}$. Dòng cảm ứng $I_c = \\frac{8}{4} = 2\\text{ A}$ (d sai).',
    },
    {
      id: 'ly-p1-q7',
      number: 7,
      topic: 'Dòng điện xoay chiều',
      prompt:
        'Cho cường độ dòng điện xoay chiều có biểu thức $i = 4\\sqrt{2}\\cos\\left(100\\pi t + \\frac{\\pi}{3}\\right)\\ \\text{(A)}$, trong đó $t$ tính bằng giây.',
      statements: [
        { id: 'a', text: 'Cường độ dòng điện hiệu dụng là $I = 4\\text{ A}$.', isTrue: true },
        { id: 'b', text: 'Tần số của dòng điện xoay chiều là $f = 50\\text{ Hz}$.', isTrue: true },
        { id: 'c', text: 'Chu kỳ của dòng điện là $T = 0{,}04\\text{ s}$.', isTrue: false },
        { id: 'd', text: 'Nhiệt lượng tỏa ra trên điện trở $R = 25\\ \\Omega$ trong $1\\text{ phút}$ là $24\\text{ kJ}$.', isTrue: true },
      ],
      explanation:
        '$I = \\frac{I_0}{\\sqrt{2}} = 4\\text{ A}$; $f = \\frac{100\\pi}{2\\pi} = 50\\text{ Hz}$; $T = \\frac{1}{f} = 0{,}02\\text{ s}$ (c sai). Nhiệt lượng $Q = I^2 R t = 4^2 \\cdot 25 \\cdot 60 = 24\\,000\\text{ J} = 24\\text{ kJ}$.',
    },
    {
      id: 'ly-p1-q8',
      number: 8,
      topic: 'Dao động điều hòa',
      prompt:
        'Một chất điểm dao động điều hòa với phương trình $x = 6\\cos(4\\pi t)\\ \\text{(cm)}$ ($t$ tính bằng giây).',
      statements: [
        { id: 'a', text: 'Biên độ dao động của chất điểm là $A = 6\\text{ cm}$.', isTrue: true },
        { id: 'b', text: 'Chu kỳ dao động của chất điểm là $T = 0{,}5\\text{ s}$.', isTrue: true },
        { id: 'c', text: 'Tốc độ cực đại của chất điểm là $24\\pi\\text{ cm/s}$.', isTrue: true },
        { id: 'd', text: 'Tại thời điểm $t = 0$, chất điểm đang đi qua vị trí cân bằng.', isTrue: false },
      ],
      explanation:
        '$T = \\frac{2\\pi}{4\\pi} = 0{,}5\\text{ s}$; $v_{\\max} = \\omega A = 4\\pi \\cdot 6 = 24\\pi\\text{ cm/s}$. Tại $t = 0$, $x = 6\\text{ cm}$ tức ở vị trí biên dương (d sai).',
    },
    {
      id: 'ly-p1-q9',
      number: 9,
      topic: 'Vật lý hạt nhân & Phóng xạ',
      prompt:
        'Đồng vị phóng xạ $^{210}_{84}\\text{Po}$ có chu kỳ bán rã $T = 138\\text{ ngày}$, phóng xạ $\\alpha$ biến thành hạt nhân chì $^{206}_{82}\\text{Pb}$. Ban đầu có $20\\text{ g}$ $^{210}_{84}\\text{Po}$ nguyên chất.',
      statements: [
        { id: 'a', text: 'Hạt nhân $^{210}_{84}\\text{Po}$ có $84$ proton và $126$ neutron.', isTrue: true },
        { id: 'b', text: 'Tia $\\alpha$ là dòng các hạt nhân nguyên tử helium $^4_2\\text{He}$.', isTrue: true },
        { id: 'c', text: 'Sau $276\\text{ ngày}$, khối lượng $^{210}_{84}\\text{Po}$ còn lại là $5\\text{ g}$.', isTrue: true },
        { id: 'd', text: 'Nếu tăng nhiệt độ của mẫu phóng xạ thì chu kỳ bán rã $T$ sẽ giảm nhanh.', isTrue: false },
      ],
      explanation:
        'Số neutron $N = 210 - 84 = 126$. Sau $t = 276 = 2T$, khối lượng còn lại $m = m_0 \\cdot 2^{-2} = 20 / 4 = 5\\text{ g}$. Phóng xạ không phụ thuộc vào nhiệt độ hay áp suất bên ngoài (d sai).',
    },
  ],
  part2: [
    {
      id: 'ly-p2-q10',
      number: 10,
      topic: 'Thang nhiệt độ',
      prompt: 'Nhiệt độ $37^\\circ\\text{C}$ tương ứng với bao nhiêu độ trên thang nhiệt độ Kelvin (lấy $0^\\circ\\text{C} = 273\\text{ K}$)?',
      options: [
        { id: 'A', text: '$236\\text{ K}$' },
        { id: 'B', text: '$300\\text{ K}$' },
        { id: 'C', text: '$310\\text{ K}$' },
        { id: 'D', text: '$337\\text{ K}$' },
      ],
      correctOption: 'C',
      explanation: 'Áp dụng $T(\\text{K}) = t(^\\circ\\text{C}) + 273 = 37 + 273 = 310\\text{ K}$.',
    },
    {
      id: 'ly-p2-q11',
      number: 11,
      topic: 'Sóng cơ học',
      prompt: 'Một sóng cơ có tần số $f = 20\\text{ Hz}$ truyền trong môi trường với tốc độ $v = 1{,}6\\text{ m/s}$. Bước sóng $\\lambda$ của sóng này là:',
      options: [
        { id: 'A', text: '$8\\text{ cm}$' },
        { id: 'B', text: '$32\\text{ cm}$' },
        { id: 'C', text: '$12{,}5\\text{ cm}$' },
        { id: 'D', text: '$4\\text{ cm}$' },
      ],
      correctOption: 'A',
      explanation: 'Bước sóng $\\lambda = \\frac{v}{f} = \\frac{1{,}6}{20} = 0{,}08\\text{ m} = 8\\text{ cm}$.',
    },
    {
      id: 'ly-p2-q12',
      number: 12,
      topic: 'Giao thoa ánh sáng Young',
      prompt:
        'Trong thí nghiệm Young về giao thoa ánh sáng, khoảng cách hai khe $a = 1\\text{ mm}$, khoảng cách từ hai khe đến màn $D = 2\\text{ m}$, ánh sáng đơn sắc có bước sóng $\\lambda = 0{,}6\\ \\mu\\text{m}$. Khoảng vân $i$ trên màn bằng:',
      options: [
        { id: 'A', text: '$0{,}6\\text{ mm}$' },
        { id: 'B', text: '$1{,}2\\text{ mm}$' },
        { id: 'C', text: '$1{,}8\\text{ mm}$' },
        { id: 'D', text: '$2{,}4\\text{ mm}$' },
      ],
      correctOption: 'B',
      explanation: 'Khoảng vân $i = \\frac{\\lambda D}{a} = \\frac{0{,}6 \\cdot 2}{1} = 1{,}2\\text{ mm}$.',
    },
    {
      id: 'ly-p2-q13',
      number: 13,
      topic: 'Điện trường & Định luật Coulomb',
      prompt:
        'Hai điện tích điểm $q_1 = 2\\cdot 10^{-6}\\text{ C}$ và $q_2 = 4\\cdot 10^{-6}\\text{ C}$ đặt cách nhau $r = 0{,}2\\text{ m}$ trong chân không ($k = 9\\cdot 10^9\\text{ N}\\cdot\\text{m}^2/\\text{C}^2$). Độ lớn lực tương tác giữa chúng bằng:',
      options: [
        { id: 'A', text: '$0{,}9\\text{ N}$' },
        { id: 'B', text: '$3{,}6\\text{ N}$' },
        { id: 'C', text: '$1{,}8\\text{ N}$' },
        { id: 'D', text: '$0{,}36\\text{ N}$' },
      ],
      correctOption: 'C',
      explanation: '$F = k\\frac{|q_1 q_2|}{r^2} = 9\\cdot 10^9 \\cdot \\frac{8\\cdot 10^{-12}}{0{,}04} = 1{,}8\\text{ N}$.',
    },
    {
      id: 'ly-p2-q14',
      number: 14,
      topic: 'Máy biến áp lý tưởng',
      prompt:
        'Một máy biến áp lý tưởng có cuộn sơ cấp $N_1 = 500$ vòng và cuộn thứ cấp $N_2 = 100$ vòng. Đặt vào hai đầu cuộn sơ cấp điện áp xoay chiều hiệu dụng $U_1 = 220\\text{ V}$. Điện áp hiệu dụng ở hai đầu cuộn thứ cấp để hở là:',
      options: [
        { id: 'A', text: '$1100\\text{ V}$' },
        { id: 'B', text: '$110\\text{ V}$' },
        { id: 'C', text: '$22\\text{ V}$' },
        { id: 'D', text: '$44\\text{ V}$' },
      ],
      correctOption: 'D',
      explanation: 'Với máy biến áp lý tưởng: $\\frac{U_2}{U_1} = \\frac{N_2}{N_1} \\Rightarrow U_2 = 220 \\cdot \\frac{100}{500} = 44\\text{ V}$.',
    },
    {
      id: 'ly-p2-q15',
      number: 15,
      topic: 'Độ hụt khối & Năng lượng liên kết',
      prompt:
        'Hạt nhân $^4_2\\text{He}$ có độ hụt khối $\\Delta m = 0{,}0304\\text{ amu}$. Lấy $1\\text{ amu}\\cdot c^2 = 931{,}5\\text{ MeV}$. Năng lượng liên kết của hạt nhân $^4_2\\text{He}$ xấp xỉ bằng:',
      options: [
        { id: 'A', text: '$28{,}3\\text{ MeV}$' },
        { id: 'B', text: '$7{,}1\\text{ MeV}$' },
        { id: 'C', text: '$14{,}2\\text{ MeV}$' },
        { id: 'D', text: '$56{,}6\\text{ MeV}$' },
      ],
      correctOption: 'A',
      explanation: '$E_{lk} = \\Delta m \\cdot c^2 = 0{,}0304 \\cdot 931{,}5 \\approx 28{,}32\\text{ MeV}$.',
    },
  ],
  part3: [
    {
      id: 'ly-p3-q16',
      number: 16,
      topic: 'Đại lượng và đơn vị đo SI',
      prompt: 'Ghép mỗi đại lượng vật lý ở Cột I với đơn vị đo chuẩn trong hệ SI ở Cột II:',
      leftTitle: 'Cột I — Đại lượng vật lý',
      rightTitle: 'Cột II — Đơn vị đo SI',
      leftItems: [
        { id: '1', text: 'Cảm ứng từ $B$' },
        { id: '2', text: 'Từ thông $\\Phi$' },
        { id: '3', text: 'Nhiệt dung riêng $c$' },
        { id: '4', text: 'Độ phóng xạ $H$' },
      ],
      rightOptions: [
        { id: 'A', text: 'Weber ($\\text{Wb}$)' },
        { id: 'B', text: 'Tesla ($\\text{T}$)' },
        { id: 'C', text: 'Henry ($\\text{H}$)' },
        { id: 'D', text: '$\\text{J/(kg}\\cdot\\text{K)}$' },
        { id: 'E', text: 'Becquerel ($\\text{Bq}$)' },
        { id: 'F', text: 'Pascal ($\\text{Pa}$)' },
      ],
      correctPairs: { '1': 'B', '2': 'A', '3': 'D', '4': 'E' },
      explanation: 'Cảm ứng từ: Tesla (B); Từ thông: Weber (A); Nhiệt dung riêng: J/(kg·K) (D); Độ phóng xạ: Becquerel (E).',
    },
    {
      id: 'ly-p3-q17',
      number: 17,
      topic: 'Các đẳng quá trình của khí lý tưởng',
      prompt: 'Ghép mỗi quá trình biến đổi trạng thái khí lý tưởng ở Cột I với hệ thức đặc trưng ở Cột II:',
      leftTitle: 'Cột I — Đẳng quá trình',
      rightTitle: 'Cột II — Hệ thức liên hệ',
      leftItems: [
        { id: '1', text: 'Quá trình đẳng nhiệt (Định luật Boyle)' },
        { id: '2', text: 'Quá trình đẳng áp (Định luật Charles)' },
        { id: '3', text: 'Quá trình đẳng tích' },
        { id: '4', text: 'Phương trình Clapeyron (khí lý tưởng)' },
      ],
      rightOptions: [
        { id: 'A', text: '$\\frac{V}{T} = \\text{hằng số}$' },
        { id: 'B', text: '$pV = nRT$' },
        { id: 'C', text: '$pV = \\text{hằng số}$' },
        { id: 'D', text: '$\\frac{p}{T} = \\text{hằng số}$' },
        { id: 'E', text: '$pT = \\text{hằng số}$' },
        { id: 'F', text: '$VT = \\text{hằng số}$' },
      ],
      correctPairs: { '1': 'C', '2': 'A', '3': 'D', '4': 'B' },
      explanation: 'Đẳng nhiệt: $pV = \\text{const}$ (C); Đẳng áp: $V/T = \\text{const}$ (A); Đẳng tích: $p/T = \\text{const}$ (D); Clapeyron: $pV = nRT$ (B).',
    },
    {
      id: 'ly-p3-q18',
      number: 18,
      topic: 'Thang sóng điện từ',
      prompt: 'Ghép mỗi loại bức xạ điện từ ở Cột I với ứng dụng đặc trưng ở Cột II:',
      leftTitle: 'Cột I — Bức xạ điện từ',
      rightTitle: 'Cột II — Ứng dụng thực tế',
      leftItems: [
        { id: '1', text: 'Tia X (Röntgen)' },
        { id: '2', text: 'Tia hồng ngoại' },
        { id: '3', text: 'Tia tử ngoại' },
        { id: '4', text: 'Sóng vô tuyến' },
      ],
      rightOptions: [
        { id: 'A', text: 'Chụp X-quang chẩn đoán xương khớp trong y học' },
        { id: 'B', text: 'Truyền thông tin phát thanh, truyền hình không dây' },
        { id: 'C', text: 'Tiệt trùng dụng cụ y tế, phát hiện vết nứt bề mặt kim loại' },
        { id: 'D', text: 'Điều khiển từ xa (remote), sấy khô nông sản' },
        { id: 'E', text: 'Gây phản ứng nhiệt hạch trong lò phản ứng' },
        { id: 'F', text: 'Tạo dòng điện một chiều trong pin điện hóa' },
      ],
      correctPairs: { '1': 'A', '2': 'D', '3': 'C', '4': 'B' },
      explanation: 'Tia X → chụp X-quang (A); Hồng ngoại → remote, sấy khô (D); Tử ngoại → tiệt trùng (C); Sóng vô tuyến → phát thanh, truyền hình (B).',
    },
    {
      id: 'ly-p3-q19',
      number: 19,
      topic: 'Các loại tia phóng xạ',
      prompt: 'Ghép mỗi loại tia phóng xạ ở Cột I với bản chất đúng ở Cột II:',
      leftTitle: 'Cột I — Tia phóng xạ',
      rightTitle: 'Cột II — Bản chất vật lý',
      leftItems: [
        { id: '1', text: 'Tia $\\alpha$' },
        { id: '2', text: 'Tia $\\beta^-$' },
        { id: '3', text: 'Tia $\\beta^+$' },
        { id: '4', text: 'Tia $\\gamma$' },
      ],
      rightOptions: [
        { id: 'A', text: 'Dòng các hạt electron ($^0_{-1}e$)' },
        { id: 'B', text: 'Dòng các hạt positron ($^0_{+1}e$)' },
        { id: 'C', text: 'Sóng điện từ có bước sóng rất ngắn (photon năng lượng cao)' },
        { id: 'D', text: 'Dòng các hạt nhân helium ($^4_2\\text{He}$)' },
        { id: 'E', text: 'Dòng các hạt neutron không mang điện' },
        { id: 'F', text: 'Dòng các nguyên tử hydrogen trung hòa' },
      ],
      correctPairs: { '1': 'D', '2': 'A', '3': 'B', '4': 'C' },
      explanation: 'Tia $\\alpha$ là $^4_2\\text{He}$ (D); $\\beta^-$ là electron (A); $\\beta^+$ là positron (B); $\\gamma$ là sóng điện từ bước sóng rất ngắn (C).',
    },
    {
      id: 'ly-p3-q20',
      number: 20,
      topic: 'Công thức Điện học & Từ học',
      prompt: 'Ghép mỗi đại lượng ở Cột I với biểu thức tính đúng ở Cột II:',
      leftTitle: 'Cột I — Đại lượng',
      rightTitle: 'Cột II — Công thức',
      leftItems: [
        { id: '1', text: 'Từ thông qua khung dây $N$ vòng' },
        { id: '2', text: 'Lực từ tác dụng lên đoạn dây dẫn thẳng' },
        { id: '3', text: 'Công suất tỏa nhiệt trên điện trở $R$' },
        { id: '4', text: 'Chu kỳ dao động con lắc lò xo' },
      ],
      rightOptions: [
        { id: 'A', text: '$F = B I l \\sin\\alpha$' },
        { id: 'B', text: '$\\Phi = N B S \\cos\\alpha$' },
        { id: 'C', text: '$P = R I^2$' },
        { id: 'D', text: '$T = 2\\pi\\sqrt{\\frac{m}{k}}$' },
        { id: 'E', text: '$T = 2\\pi\\sqrt{\\frac{k}{m}}$' },
        { id: 'F', text: '$\\Phi = N B S \\tan\\alpha$' },
      ],
      correctPairs: { '1': 'B', '2': 'A', '3': 'C', '4': 'D' },
      explanation: 'Từ thông (B), Lực từ (A), Công suất tỏa nhiệt (C), Chu kỳ con lắc lò xo (D).',
    },
  ],
  part4: [
    {
      id: 'ly-p4-q21',
      number: 21,
      topic: 'Nhiệt nóng chảy riêng',
      prompt:
        'Biết nhiệt nóng chảy riêng của nước đá là $\\lambda = 3{,}34 \\times 10^5\\text{ J/kg}$. Tính nhiệt lượng cần cung cấp để làm nóng chảy hoàn toàn $0{,}5\\text{ kg}$ nước đá ở $0^\\circ\\text{C}$ (đơn vị: $\\text{kJ}$).',
      correctAnswer: '167',
      unit: 'kJ',
      explanation: 'Nhiệt lượng cần thiết $Q = \\lambda m = 3{,}34\\cdot 10^5 \\cdot 0{,}5 = 167\\,000\\text{ J} = 167\\text{ kJ}$.',
    },
    {
      id: 'ly-p4-q22',
      number: 22,
      topic: 'Quá trình đẳng áp',
      prompt:
        'Một lượng khí lý tưởng có thể tích $V_1 = 4\\text{ lít}$ ở nhiệt độ $27^\\circ\\text{C}$. Khi đun nóng đẳng áp lượng khí này đến nhiệt độ $177^\\circ\\text{C}$, thể tích của khối khí bằng bao nhiêu lít?',
      correctAnswer: '6',
      unit: 'lít',
      explanation:
        '$T_1 = 300\\text{ K}$, $T_2 = 177 + 273 = 450\\text{ K}$. Theo định luật Charles: $V_2 = V_1 \\cdot \\frac{T_2}{T_1} = 4 \\cdot \\frac{450}{300} = 6\\text{ lít}$.',
    },
    {
      id: 'ly-p4-q23',
      number: 23,
      topic: 'Cảm ứng từ trong ống dây',
      prompt:
        'Một ống dây hình trụ dài $l = 0{,}4\\text{ m}$ gồm $N = 1000$ vòng dây có dòng điện $I = 2\\text{ A}$ chạy qua. Lấy $\\pi = 3{,}14$. Tính độ lớn cảm ứng từ bên trong lòng ống dây theo đơn vị $\\text{mT}$ (làm tròn đến hàng phần trăm).',
      correctAnswer: '6,28',
      acceptedAnswers: ['6.28'],
      unit: 'mT',
      explanation:
        '$B = 4\\pi\\cdot 10^{-7} \\cdot \\frac{N}{l} \\cdot I = 4 \\cdot 3{,}14 \\cdot 10^{-7} \\cdot \\frac{1000}{0{,}4} \\cdot 2 = 6{,}28 \\cdot 10^{-3}\\text{ T} = 6{,}28\\text{ mT}$.',
    },
    {
      id: 'ly-p4-q24',
      number: 24,
      topic: 'Con lắc lò xo',
      prompt:
        'Một con lắc lò xo gồm vật nặng khối lượng $m = 0{,}4\\text{ kg}$ và lò xo có độ cứng $k = 100\\text{ N/m}$ dao động điều hòa với biên độ $A = 4\\text{ cm}$. Tính cơ năng của con lắc (đơn vị: $\\text{mJ}$).',
      correctAnswer: '80',
      unit: 'mJ',
      explanation:
        'Đổi $A = 0{,}04\\text{ m}$. Cơ năng $W = \\frac{1}{2}kA^2 = \\frac{1}{2} \\cdot 100 \\cdot (0{,}04)^2 = 0{,}08\\text{ J} = 80\\text{ mJ}$.',
    },
    {
      id: 'ly-p4-q25',
      number: 25,
      topic: 'Định luật phóng xạ',
      prompt:
        'Một mẫu chất phóng xạ có chu kỳ bán rã $T = 8\\text{ ngày}$. Ban đầu mẫu có khối lượng $64\\text{ g}$. Sau bao nhiêu ngày thì khối lượng chất phóng xạ còn lại đúng bằng $4\\text{ g}$?',
      correctAnswer: '32',
      unit: 'ngày',
      explanation:
        'Ta có $\\frac{m}{m_0} = \\frac{4}{64} = \\frac{1}{16} = 2^{-4} \\Rightarrow t = 4T = 4 \\cdot 8 = 32\\text{ ngày}$.',
    },
  ],
};
