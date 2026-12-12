import { VsatExam } from '../types/exam';

export const SAMPLE_CHEMISTRY_EXAM: VsatExam = {
  id: 'vsat-hoa-2026-de-01',
  subject: 'hoa',
  title: 'Đề thi thử V-SAT Hóa học 2026 — Đề chuẩn số 01',
  code: 'VSAT-H01',
  source: 'Cấu trúc 4 phần chuẩn mới (25 câu · 150 điểm)',
  durationMinutes: 60,
  createdAt: '2026-03-17T08:00:00.000Z',
  isCustom: false,
  part1: [
    {
      id: 'hoa-p1-q1',
      number: 1,
      topic: 'Ester và phản ứng xà phòng hóa',
      prompt:
        'Cho ester $X$ có công thức cấu tạo $\\text{CH}_3\\text{COOC}_2\\text{H}_5$. Xét tính đúng sai của các mệnh đề sau:',
      statements: [
        { id: 'a', text: 'Tên gọi của $X$ là ethyl acetate.', isTrue: true },
        { id: 'b', text: 'Công thức phân tử của $X$ là $\\text{C}_4\\text{H}_8\\text{O}_2$.', isTrue: true },
        { id: 'c', text: 'Thủy phân $X$ trong dung dịch $\\text{NaOH}$ đun nóng thu được $\\text{CH}_3\\text{OH}$.', isTrue: false },
        { id: 'd', text: 'Ở điều kiện thường, $X$ là chất lỏng có mùi thơm dễ chịu, ít tan trong nước.', isTrue: true },
      ],
      explanation:
        '$\\text{CH}_3\\text{COOC}_2\\text{H}_5$ là ethyl acetate ($\\text{C}_4\\text{H}_8\\text{O}_2$). Khi thủy phân trong $\\text{NaOH}$ thu được $\\text{CH}_3\\text{COONa}$ và $\\text{C}_2\\text{H}_5\\text{OH}$ (c sai).',
    },
    {
      id: 'hoa-p1-q2',
      number: 2,
      topic: 'Carbohydrate — Glucose',
      prompt:
        'Glucose ($\\text{C}_6\\text{H}_{12}\\text{O}_6$) là monosaccharide phổ biến trong tự nhiên và trong máu người. Xét các mệnh đề sau:',
      statements: [
        { id: 'a', text: 'Dung dịch glucose hòa tan được $\\text{Cu(OH)}_2$ ở nhiệt độ thường tạo dung dịch màu xanh lam.', isTrue: true },
        { id: 'b', text: 'Glucose tham gia phản ứng tráng bạc với thuốc thử Tollens tạo kết tủa $\\text{Ag}$.', isTrue: true },
        { id: 'c', text: 'Glucose tham gia phản ứng thủy phân trong môi trường acid tạo hai phân tử monosaccharide.', isTrue: false },
        { id: 'd', text: 'Lên men rượu $1\\text{ mol}$ glucose với hiệu suất $100\\%$ thu được $2\\text{ mol}\\ \\text{C}_2\\text{H}_5\\text{OH}$.', isTrue: true },
      ],
      explanation:
        'Glucose là monosaccharide nên không bị thủy phân (c sai). Phương trình lên men: $\\text{C}_6\\text{H}_{12}\\text{O}_6 \\to 2\\text{C}_2\\text{H}_5\\text{OH} + 2\\text{CO}_2$.',
    },
    {
      id: 'hoa-p1-q3',
      number: 3,
      topic: 'Amine và tính base',
      prompt: 'Xét hai hợp chất hữu cơ chứa nitrogen là methylamine ($\\text{CH}_3\\text{NH}_2$) và aniline ($\\text{C}_6\\text{H}_5\\text{NH}_2$):',
      statements: [
        { id: 'a', text: 'Cả methylamine và aniline đều là amine bậc một.', isTrue: true },
        { id: 'b', text: 'Dung dịch methylamine làm quỳ tím chuyển sang màu xanh.', isTrue: true },
        { id: 'c', text: 'Lực base của aniline mạnh hơn lực base của methylamine.', isTrue: false },
        { id: 'd', text: 'Aniline phản ứng với nước bromine tạo kết tủa trắng 2,4,6-tribromoaniline.', isTrue: true },
      ],
      explanation:
        'Nhóm phenyl hút electron làm giảm mật độ electron trên nguyên tử N, nên lực base của aniline yếu hơn $\\text{NH}_3$ và yếu hơn methylamine (c sai).',
    },
    {
      id: 'hoa-p1-q4',
      number: 4,
      topic: 'Amino acid & Peptide',
      prompt: 'Cho amino acid glycine ($\\text{H}_2\\text{N}-\\text{CH}_2-\\text{COOH}$). Xét tính đúng sai của các mệnh đề sau:',
      statements: [
        { id: 'a', text: 'Glycine là hợp chất có tính lưỡng tính, vừa tác dụng với $\\text{HCl}$ vừa tác dụng với $\\text{NaOH}$.', isTrue: true },
        { id: 'b', text: 'Phân tử khối của glycine bằng $75\\text{ amu}$.', isTrue: true },
        { id: 'c', text: 'Dung dịch glycine làm quỳ tím đổi sang màu đỏ rõ rệt.', isTrue: false },
        { id: 'd', text: 'Ở điều kiện thường, glycine là chất rắn kết tinh, dễ tan trong nước.', isTrue: true },
      ],
      explanation:
        'Glycine có $1$ nhóm $-\\text{NH}_2$ và $1$ nhóm $-\\text{COOH}$ nên dung dịch có môi trường gần trung tính, không làm đổi màu quỳ tím (c sai).',
    },
    {
      id: 'hoa-p1-q5',
      number: 5,
      topic: 'Polymer và vật liệu polymer',
      prompt: 'Xét các loại polymer phổ biến: polyethylene (PE), poly(vinyl chloride) (PVC), nylon-6,6 và tinh bột:',
      statements: [
        { id: 'a', text: 'Polyethylene (PE) được điều chế bằng phản ứng trùng hợp ethylene ($\\text{CH}_2=\\text{CH}_2$).', isTrue: true },
        { id: 'b', text: 'Nylon-6,6 được điều chế bằng phản ứng trùng ngưng.', isTrue: true },
        { id: 'c', text: 'PVC là polymer thiên nhiên thuộc loại polysaccharide.', isTrue: false },
        { id: 'd', text: 'Tinh bột có cấu tạo gồm các mắt xích $\\alpha\\text{-glucose}$ liên kết với nhau.', isTrue: true },
      ],
      explanation:
        'PVC là polymer tổng hợp được điều chế từ vinyl chloride ($\\text{CH}_2=\\text{CHCl}$) bằng phản ứng trùng hợp, không phải polymer thiên nhiên (c sai).',
    },
    {
      id: 'hoa-p1-q6',
      number: 6,
      topic: 'Thế điện cực chuẩn & Pin Galvani',
      prompt:
        'Cho cặp oxi hóa – khử chuẩn: $E^\\circ_{\\text{Zn}^{2+}/\\text{Zn}} = -0{,}76\\text{ V}$ và $E^\\circ_{\\text{Cu}^{2+}/\\text{Cu}} = +0{,}34\\text{ V}$. Lập một pin điện hóa Zn – Cu ở điều kiện chuẩn.',
      statements: [
        { id: 'a', text: 'Điện cực kẽm ($\\text{Zn}$) đóng vai trò là anode (cực âm).', isTrue: true },
        { id: 'b', text: 'Tại cathode (cực dương) xảy ra quá trình khử $\\text{Cu}^{2+} + 2e \\to \\text{Cu}$.', isTrue: true },
        { id: 'c', text: 'Sức điện động chuẩn của pin Zn – Cu bằng $1{,}10\\text{ V}$.', isTrue: true },
        { id: 'd', text: 'Trong quá trình pin hoạt động, khối lượng thanh đồng giảm dần.', isTrue: false },
      ],
      explanation:
        '$E^\\circ_{\\text{pin}} = E^\\circ_{\\text{cathode}} - E^\\circ_{\\text{anode}} = 0{,}34 - (-0{,}76) = 1{,}10\\text{ V}$. Tại cathode, $\\text{Cu}^{2+}$ bị khử thành $\\text{Cu}$ bám vào điện cực nên khối lượng thanh đồng tăng dần (d sai).',
    },
    {
      id: 'hoa-p1-q7',
      number: 7,
      topic: 'Điện phân dung dịch',
      prompt:
        'Tiến hành điện phân dung dịch $\\text{CuSO}_4$ loãng với các điện cực trơ (graphite) trong một thời gian thấy có khí thoát ra ở anode.',
      statements: [
        { id: 'a', text: 'Tại cathode (cực âm), ion $\\text{Cu}^{2+}$ bị khử thành kim loại $\\text{Cu}$.', isTrue: true },
        { id: 'b', text: 'Khí thoát ra ở anode (cực dương) là khí oxygen ($\\text{O}_2$).', isTrue: true },
        { id: 'c', text: 'Trong quá trình điện phân, giá trị $\\text{pH}$ của dung dịch tăng dần.', isTrue: false },
        { id: 'd', text: 'Phương trình điện phân là $2\\text{CuSO}_4 + 2\\text{H}_2\\text{O} \\xrightarrow{\\text{đpdd}} 2\\text{Cu} + \\text{O}_2\\uparrow + 2\\text{H}_2\\text{SO}_4$.', isTrue: true },
      ],
      explanation:
        'Phản ứng tạo ra $\\text{H}_2\\text{SO}_4$ làm tăng nồng độ $\\text{H}^+$, do đó $\\text{pH}$ của dung dịch giảm dần (c sai).',
    },
    {
      id: 'hoa-p1-q8',
      number: 8,
      topic: 'Kim loại kiềm & Kiềm thổ',
      prompt: 'Xét các nguyên tố kim loại nhóm IA ($\\text{Na, K}$) và nhóm IIA ($\\text{Mg, Ca}$):',
      statements: [
        { id: 'a', text: 'Các kim loại nhóm IA chỉ có $1$ electron ở lớp vỏ ngoài cùng.', isTrue: true },
        { id: 'b', text: 'Kim loại $\\text{Na}$ phản ứng mãnh liệt với nước ở nhiệt độ thường giải phóng khí $\\text{H}_2$.', isTrue: true },
        { id: 'c', text: 'Nước cứng tạm thời chứa các muối $\\text{Ca(HCO}_3)_2$ và $\\text{Mg(HCO}_3)_2$.', isTrue: true },
        { id: 'd', text: 'Có thể làm mềm nước cứng vĩnh cửu chỉ bằng cách đun sôi nước.', isTrue: false },
      ],
      explanation:
        'Đun sôi chỉ làm mềm được nước cứng tạm thời (phân hủy muối hydrocarbonate), không làm mềm được nước cứng vĩnh cửu chứa $\\text{Cl}^-, \\text{SO}_4^{2-}$ (d sai).',
    },
    {
      id: 'hoa-p1-q9',
      number: 9,
      topic: 'Cân bằng hóa học & Nguyên lý Le Chatelier',
      prompt:
        'Xét cân bằng tổng hợp ammonia: $\\text{N}_2(g) + 3\\text{H}_2(g) \\rightleftharpoons 2\\text{NH}_3(g)$ có $\\Delta_r H^\\circ_{298} = -91{,}8\\text{ kJ}$.',
      statements: [
        { id: 'a', text: 'Phản ứng thuận là phản ứng tỏa nhiệt.', isTrue: true },
        { id: 'b', text: 'Khi tăng áp suất chung của hệ, cân bằng chuyển dịch theo chiều thuận.', isTrue: true },
        { id: 'c', text: 'Khi tăng nhiệt độ, cân bằng chuyển dịch theo chiều thuận.', isTrue: false },
        { id: 'd', text: 'Thêm chất xúc tác sắt làm tăng tốc độ đạt trạng thái cân bằng nhưng không làm chuyển dịch cân bằng.', isTrue: true },
      ],
      explanation:
        'Vì phản ứng thuận tỏa nhiệt ($\\Delta H < 0$), theo nguyên lý Le Chatelier khi tăng nhiệt độ cân bằng chuyển dịch theo chiều nghịch (thu nhiệt) (c sai).',
    },
  ],
  part2: [
    {
      id: 'hoa-p2-q10',
      number: 10,
      topic: 'Chất béo — Lipid',
      prompt: 'Chất nào sau đây là chất béo no (triglyceride rắn ở điều kiện thường)?',
      options: [
        { id: 'A', text: 'Triolein: $(\\text{C}_{17}\\text{H}_{33}\\text{COO})_3\\text{C}_3\\text{H}_5$' },
        { id: 'B', text: 'Tristearin: $(\\text{C}_{17}\\text{H}_{35}\\text{COO})_3\\text{C}_3\\text{H}_5$' },
        { id: 'C', text: 'Trilinolein: $(\\text{C}_{17}\\text{H}_{31}\\text{COO})_3\\text{C}_3\\text{H}_5$' },
        { id: 'D', text: 'Methyl oleate: $\\text{C}_{17}\\text{H}_{33}\\text{COOCH}_3$' },
      ],
      correctOption: 'B',
      explanation: 'Tristearin tạo từ acid béo no stearic acid ($\\text{C}_{17}\\text{H}_{35}\\text{COOH}$) và glycerol nên là chất béo no, tồn tại ở trạng thái rắn.',
    },
    {
      id: 'hoa-p2-q11',
      number: 11,
      topic: 'Dung dịch & pH',
      prompt: 'Dung dịch $\\text{HCl}$ có nồng độ $0{,}01\\text{ M}$ ở $25^\\circ\\text{C}$ có giá trị $\\text{pH}$ bằng:',
      options: [
        { id: 'A', text: '$1$' },
        { id: 'B', text: '$3$' },
        { id: 'C', text: '$2$' },
        { id: 'D', text: '$12$' },
      ],
      correctOption: 'C',
      explanation: '$\\text{HCl}$ là acid mạnh phân li hoàn toàn: $[\\text{H}^+] = 0{,}01 = 10^{-2}\\text{ M} \\Rightarrow \\text{pH} = -\\log(10^{-2}) = 2$.',
    },
    {
      id: 'hoa-p2-q12',
      number: 12,
      topic: 'Điều chế kim loại',
      prompt: 'Trong công nghiệp, kim loại nhôm ($\\text{Al}$) được sản xuất bằng phương pháp nào sau đây?',
      options: [
        { id: 'A', text: 'Điện phân nóng chảy $\\text{Al}_2\\text{O}_3$ có mặt cryolite' },
        { id: 'B', text: 'Khử $\\text{Al}_2\\text{O}_3$ bằng khí $\\text{CO}$ ở nhiệt độ cao' },
        { id: 'C', text: 'Điện phân dung dịch $\\text{AlCl}_3$ có màng ngăn' },
        { id: 'D', text: 'Cho kim loại $\\text{Fe}$ tác dụng với dung dịch $\\text{Al}_2(\\text{SO}_4)_3$' },
      ],
      correctOption: 'A',
      explanation: 'Nhôm là kim loại hoạt động mạnh nên phải điều chế bằng phương pháp điện phân nóng chảy $\\text{Al}_2\\text{O}_3$ hòa tan trong cryolite ($\\text{Na}_3\\text{AlF}_6$).',
    },
    {
      id: 'hoa-p2-q13',
      number: 13,
      topic: 'Số oxi hóa & Phản ứng oxi hóa – khử',
      prompt: 'Số oxi hóa của nguyên tử chromium ($\\text{Cr}$) trong hợp chất $\\text{K}_2\\text{Cr}_2\\text{O}_7$ là:',
      options: [
        { id: 'A', text: '$+2$' },
        { id: 'B', text: '$+3$' },
        { id: 'C', text: '$+7$' },
        { id: 'D', text: '$+6$' },
      ],
      correctOption: 'D',
      explanation: 'Ta có $2(+1) + 2x + 7(-2) = 0 \\Rightarrow 2x = 12 \\Rightarrow x = +6$.',
    },
    {
      id: 'hoa-p2-q14',
      number: 14,
      topic: 'Phản ứng của kim loại với dung dịch acid',
      prompt:
        'Cho $5{,}6\\text{ g}$ bột sắt ($\\text{Fe} = 56$) phản ứng hoàn toàn với dung dịch $\\text{HCl}$ dư. Thể tích khí $\\text{H}_2$ thu được ở điều kiện chuẩn ($24{,}79\\text{ L/mol}$) là:',
      options: [
        { id: 'A', text: '$1{,}2395\\text{ lít}$' },
        { id: 'B', text: '$2{,}479\\text{ lít}$' },
        { id: 'C', text: '$3{,}7185\\text{ lít}$' },
        { id: 'D', text: '$4{,}958\\text{ lít}$' },
      ],
      correctOption: 'B',
      explanation: '$n_{\\text{Fe}} = \\frac{5{,}6}{56} = 0{,}1\\text{ mol}$. $\\text{Fe} + 2\\text{HCl} \\to \\text{FeCl}_2 + \\text{H}_2\\uparrow \\Rightarrow n_{\\text{H}_2} = 0{,}1\\text{ mol} \\Rightarrow V = 0{,}1 \\cdot 24{,}79 = 2{,}479\\text{ lít}$.',
    },
    {
      id: 'hoa-p2-q15',
      number: 15,
      topic: 'Cấu hình electron nguyên tử',
      prompt: 'Nguyên tử sắt ($\\text{Fe}, Z = 26$) khi mất $2$ electron tạo thành ion $\\text{Fe}^{2+}$ có cấu hình electron là:',
      options: [
        { id: 'A', text: '$[\\text{Ar}]3d^6$' },
        { id: 'B', text: '$[\\text{Ar}]3d^5$' },
        { id: 'C', text: '$[\\text{Ar}]3d^4 4s^2$' },
        { id: 'D', text: '$[\\text{Ar}]3d^6 4s^2$' },
      ],
      correctOption: 'A',
      explanation: 'Nguyên tử $\\text{Fe}$ ($Z=26$) có cấu hình $[\\text{Ar}]3d^6 4s^2$. Khi nhường $2$ electron lớp ngoài cùng $4s^2$ thu được $\\text{Fe}^{2+}$: $[\\text{Ar}]3d^6$.',
    },
  ],
  part3: [
    {
      id: 'hoa-p3-q16',
      number: 16,
      topic: 'Nhận biết hợp chất hữu cơ',
      prompt: 'Ghép mỗi chất hữu cơ ở Cột I với thuốc thử và hiện tượng nhận biết đặc trưng ở Cột II:',
      leftTitle: 'Cột I — Chất cần nhận biết',
      rightTitle: 'Cột II — Thuốc thử & Hiện tượng',
      leftItems: [
        { id: '1', text: 'Hồ tinh bột' },
        { id: '2', text: 'Glycerol ($\\text{C}_3\\text{H}_5(\\text{OH})_3$)' },
        { id: '3', text: 'Lòng trắng trứng (protein)' },
        { id: '4', text: 'Dung dịch aniline' },
      ],
      rightOptions: [
        { id: 'A', text: 'Dung dịch $\\text{I}_2$ tạo màu xanh tím đặc trưng' },
        { id: 'B', text: 'Nước $\\text{Br}_2$ tạo kết tủa trắng' },
        { id: 'C', text: '$\\text{Cu(OH)}_2$ trong môi trường kiềm tạo màu tím (phản ứng biuret)' },
        { id: 'D', text: '$\\text{Cu(OH)}_2$ ở nhiệt độ thường tạo dung dịch xanh lam' },
        { id: 'E', text: 'Quỳ tím chuyển sang màu đỏ' },
        { id: 'F', text: 'Dung dịch $\\text{NaCl}$ tạo kết tủa đỏ gạch' },
      ],
      correctPairs: { '1': 'A', '2': 'D', '3': 'C', '4': 'B' },
      explanation: 'Tinh bột + $\\text{I}_2$ xanh tím (A); Glycerol + $\\text{Cu(OH)}_2$ xanh lam (D); Protein có phản ứng màu biuret tím (C); Aniline + nước $\\text{Br}_2$ kết tủa trắng (B).',
    },
    {
      id: 'hoa-p3-q17',
      number: 17,
      topic: 'Phân loại Carbohydrate',
      prompt: 'Ghép mỗi carbohydrate ở Cột I với đặc điểm phân loại đúng ở Cột II:',
      leftTitle: 'Cột I — Carbohydrate',
      rightTitle: 'Cột II — Đặc điểm cấu tạo',
      leftItems: [
        { id: '1', text: 'Glucose' },
        { id: '2', text: 'Saccharose' },
        { id: '3', text: 'Cellulose' },
        { id: '4', text: 'Fructose' },
      ],
      rightOptions: [
        { id: 'A', text: 'Disaccharide gồm 1 gốc $\\alpha\\text{-glucose}$ và 1 gốc $\\beta\\text{-fructose}$' },
        { id: 'B', text: 'Polysaccharide tạo từ các mắt xích $\\beta\\text{-glucose}$ mạch không phân nhánh' },
        { id: 'C', text: 'Monosaccharide dạng mạch hở chứa nhóm chức aldehyde ($-\\text{CHO}$)' },
        { id: 'D', text: 'Monosaccharide dạng mạch hở chứa nhóm chức ketone ($-\\text{CO}-$)' },
        { id: 'E', text: 'Polysaccharide tạo từ các mắt xích $\\alpha\\text{-glucose}$ có nhánh amylopectin' },
        { id: 'F', text: 'Disaccharide gồm 2 gốc $\\beta\\text{-fructose}$' },
      ],
      correctPairs: { '1': 'C', '2': 'A', '3': 'B', '4': 'D' },
      explanation: 'Glucose (C), Saccharose (A), Cellulose (B), Fructose (D).',
    },
    {
      id: 'hoa-p3-q18',
      number: 18,
      topic: 'Tên gọi & Ứng dụng hợp chất vô cơ',
      prompt: 'Ghép mỗi hợp chất vô cơ ở Cột I với tên gọi thông thường / ứng dụng đúng ở Cột II:',
      leftTitle: 'Cột I — Công thức hóa học',
      rightTitle: 'Cột II — Tên gọi / Ứng dụng',
      leftItems: [
        { id: '1', text: '$\\text{NaHCO}_3$' },
        { id: '2', text: '$\\text{CaCO}_3$' },
        { id: '3', text: '$\\text{CaSO}_4\\cdot 2\\text{H}_2\\text{O}$' },
        { id: '4', text: '$\\text{Na}_2\\text{CO}_3$' },
      ],
      rightOptions: [
        { id: 'A', text: 'Thạch cao sống, dùng sản xuất xi măng và phấn viết' },
        { id: 'B', text: 'Baking soda, dùng làm bột nở thực phẩm và thuốc giảm đau dạ dày' },
        { id: 'C', text: 'Soda, dùng sản xuất thủy tinh và làm mềm nước cứng' },
        { id: 'D', text: 'Thành phần chính của đá vôi, đá phấn' },
        { id: 'E', text: 'Vôi sống, dùng khử chua đất trồng' },
        { id: 'F', text: 'Xút ăn da, dùng sản xuất xà phòng' },
      ],
      correctPairs: { '1': 'B', '2': 'D', '3': 'A', '4': 'C' },
      explanation: '$\\text{NaHCO}_3$ (B), $\\text{CaCO}_3$ (D), $\\text{CaSO}_4\\cdot 2\\text{H}_2\\text{O}$ (A), $\\text{Na}_2\\text{CO}_3$ (C).',
    },
    {
      id: 'hoa-p3-q19',
      number: 19,
      topic: 'Polymer và Monomer tạo thành',
      prompt: 'Ghép mỗi polymer ở Cột I với monomer tương ứng ở Cột II:',
      leftTitle: 'Cột I — Polymer',
      rightTitle: 'Cột II — Monomer',
      leftItems: [
        { id: '1', text: 'Poly(methyl methacrylate) (thủy tinh hữu cơ)' },
        { id: '2', text: 'Polystyrene (PS)' },
        { id: '3', text: 'Polyacrylonitrile (tơ nitron)' },
        { id: '4', text: 'Polyisoprene (cao su isoprene)' },
      ],
      rightOptions: [
        { id: 'A', text: '$\\text{CH}_2=\\text{CH}-\\text{CN}$' },
        { id: 'B', text: '$\\text{C}_6\\text{H}_5-\\text{CH}=\\text{CH}_2$' },
        { id: 'C', text: '$\\text{CH}_2=\\text{C(CH}_3)-\\text{COOCH}_3$' },
        { id: 'D', text: '$\\text{CH}_2=\\text{C(CH}_3)-\\text{CH}=\\text{CH}_2$' },
        { id: 'E', text: '$\\text{CH}_2=\\text{CH}-\\text{Cl}$' },
        { id: 'F', text: '$\\text{CH}_2=\\text{CH}-\\text{CH}=\\text{CH}_2$' },
      ],
      correctPairs: { '1': 'C', '2': 'B', '3': 'A', '4': 'D' },
      explanation: 'PMMA (C), PS (B), Tơ nitron (A), Cao su isoprene (D).',
    },
    {
      id: 'hoa-p3-q20',
      number: 20,
      topic: 'Nhận biết ion trong dung dịch',
      prompt: 'Ghép mỗi ion trong dung dịch ở Cột I với hiện tượng đặc trưng khi thử ở Cột II:',
      leftTitle: 'Cột I — Ion trong dung dịch',
      rightTitle: 'Cột II — Hiện tượng nhận biết',
      leftItems: [
        { id: '1', text: '$\\text{SO}_4^{2-}$' },
        { id: '2', text: '$\\text{Cl}^-$' },
        { id: '3', text: '$\\text{Fe}^{3+}$' },
        { id: '4', text: '$\\text{NH}_4^+$' },
      ],
      rightOptions: [
        { id: 'A', text: 'Tác dụng với dung dịch $\\text{AgNO}_3$ tạo kết tủa trắng' },
        { id: 'B', text: 'Tác dụng với dung dịch $\\text{BaCl}_2$ tạo kết tủa trắng không tan trong $\\text{HCl}$' },
        { id: 'C', text: 'Đun nóng với dung dịch $\\text{NaOH}$ thoát khí mùi khai làm xanh quỳ tím ẩm' },
        { id: 'D', text: 'Tác dụng với dung dịch $\\text{NaOH}$ tạo kết tủa màu nâu đỏ' },
        { id: 'E', text: 'Tác dụng với dung dịch $\\text{NaOH}$ tạo kết tủa màu xanh lam' },
        { id: 'F', text: 'Đốt trên ngọn lửa không màu cho màu tím hoa cà' },
      ],
      correctPairs: { '1': 'B', '2': 'A', '3': 'D', '4': 'C' },
      explanation: '$\\text{SO}_4^{2-} \\to \\text{BaSO}_4$ trắng (B); $\\text{Cl}^- \\to \\text{AgCl}$ trắng (A); $\\text{Fe}^{3+} \\to \\text{Fe(OH)}_3$ nâu đỏ (D); $\\text{NH}_4^+ \\to \\text{NH}_3$ mùi khai (C).',
    },
  ],
  part4: [
    {
      id: 'hoa-p4-q21',
      number: 21,
      topic: 'Thủy phân Ester',
      prompt:
        'Đun nóng hoàn toàn $8{,}8\\text{ g}$ ethyl acetate ($\\text{CH}_3\\text{COOC}_2\\text{H}_5$, $M = 88$) với lượng dư dung dịch $\\text{NaOH}$. Cô cạn dung dịch sau phản ứng thu được bao nhiêu gam muối khan $\\text{CH}_3\\text{COONa}$ ($M = 82$)?',
      correctAnswer: '8,2',
      acceptedAnswers: ['8.2'],
      unit: 'gam',
      explanation:
        '$n_{\\text{ester}} = \\frac{8{,}8}{88} = 0{,}1\\text{ mol} \\Rightarrow n_{\\text{CH}_3\\text{COONa}} = 0{,}1\\text{ mol} \\Rightarrow m = 0{,}1 \\cdot 82 = 8{,}2\\text{ g}$.',
    },
    {
      id: 'hoa-p4-q22',
      number: 22,
      topic: 'Phản ứng tráng bạc Glucose',
      prompt:
        'Cho $18\\text{ g}$ glucose ($M = 180$) tác dụng hoàn toàn với lượng dư thuốc thử Tollens ($\\text{AgNO}_3/\\text{NH}_3$). Tính khối lượng bạc kim loại ($\\text{Ag} = 108$) thu được (đơn vị: gam).',
      correctAnswer: '21,6',
      acceptedAnswers: ['21.6'],
      unit: 'gam',
      explanation:
        '$n_{\\text{glucose}} = \\frac{18}{180} = 0{,}1\\text{ mol}$. Vì $1$ glucose tạo $2\\text{ Ag}$ nên $n_{\\text{Ag}} = 0{,}2\\text{ mol} \\Rightarrow m_{\\text{Ag}} = 0{,}2 \\cdot 108 = 21{,}6\\text{ g}$.',
    },
    {
      id: 'hoa-p4-q23',
      number: 23,
      topic: 'Đồng phân cấu tạo Ester',
      prompt: 'Có bao nhiêu đồng phân cấu tạo ester ứng với công thức phân tử $\\text{C}_4\\text{H}_8\\text{O}_2$?',
      correctAnswer: '4',
      explanation:
        'Có $4$ ester ứng với $\\text{C}_4\\text{H}_8\\text{O}_2$: $\\text{HCOOCH}_2\\text{CH}_2\\text{CH}_3$, $\\text{HCOOCH(CH}_3)_2$, $\\text{CH}_3\\text{COOC}_2\\text{H}_5$ và $\\text{C}_2\\text{H}_5\\text{COOCH}_3$.',
    },
    {
      id: 'hoa-p4-q24',
      number: 24,
      topic: 'Phản ứng của Amino acid với Acid',
      prompt:
        'Cho $15\\text{ g}$ glycine ($\\text{H}_2\\text{N}-\\text{CH}_2-\\text{COOH}$, $M = 75$) tác dụng vừa đủ với dung dịch $\\text{HCl}$. Tính khối lượng muối $\\text{ClH}_3\\text{N}-\\text{CH}_2-\\text{COOH}$ ($M = 111{,}5$) thu được (đơn vị: gam).',
      correctAnswer: '22,3',
      acceptedAnswers: ['22.3'],
      unit: 'gam',
      explanation:
        '$n_{\\text{Gly}} = \\frac{15}{75} = 0{,}2\\text{ mol} \\Rightarrow n_{\\text{muối}} = 0{,}2\\text{ mol} \\Rightarrow m = 0{,}2 \\cdot 111{,}5 = 22{,}3\\text{ g}$.',
    },
    {
      id: 'hoa-p4-q25',
      number: 25,
      topic: 'Định luật Faraday trong Điện phân',
      prompt:
        'Điện phân dung dịch $\\text{CuSO}_4$ bằng dòng điện không đổi cường độ $I = 5\\text{ A}$ trong thời gian $t = 1930\\text{ giây}$. Lấy hằng số Faraday $F = 96\\,500\\text{ C/mol}$ và $\\text{Cu} = 64$. Tính khối lượng kim loại đồng bám trên cathode (đơn vị: gam).',
      correctAnswer: '3,2',
      acceptedAnswers: ['3.2'],
      unit: 'gam',
      explanation:
        'Áp dụng công thức Faraday: $m = \\frac{A I t}{n F} = \\frac{64 \\cdot 5 \\cdot 1930}{2 \\cdot 96500} = 3{,}2\\text{ g}$.',
    },
  ],
};
