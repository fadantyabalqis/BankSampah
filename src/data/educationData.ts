import type {
  FaspolStage,
  GlossaryTerm,
  PolymerGuide,
  SortingItem,
} from '../types/education';

export const BSB_EDUCATION_MEDIA = {
  heroWorkshop: '/src/assets/images/hero_bsb_faspol_1797041401574.jpg',
  petasolFuel: '/src/assets/images/product_petasol_fuel_1797041400927.jpg',
  faspolReactor: '/src/assets/images/product_faspol_reactor_1797041401262.jpg',
  derivativeCrafts: '/src/assets/images/product_derivative_crafts_1797041401681.jpg',
  communitySorting: '/src/assets/images/community_kasilib_workshop_1797041403258.jpg',
};

export const POLYMER_GUIDES: PolymerGuide[] = [
  {
    id: 'pp',
    codeNumber: '5',
    acronym: 'PP',
    fullName: 'Polypropylene (Polipropilena)',
    popularName: 'Plastik Kaku Tahan Panas (Gelas Cup, Ember, Wadah Makan)',
    eligibility: 'faspol',
    eligibilityLabel: 'Layak Mesin FASPOL · Penghasil Utama Petasol',
    summary:
      'Plastik kode angka 5 di dalam segitiga daur ulang. Rantai kimianya murni terdiri dari karbon dan hidrogen sehingga sangat bersih saat diubah menjadi bahan bakar Petasol.',
    plainExplanation:
      'Bayangkan PP sebagai bahan bakar padat yang sedang "membeku" menjadi bentuk gelas atau ember. Karena bahan penyusunnya mirip dengan minyak bumi (hanya unsur Karbon dan Hidrogen), saat dipanaskan tanpa oksigen di mesin FASPOL, plastik PP pecah kembali menjadi uap minyak yang setelah didinginkan berubah menjadi solar Petasol berkualitas tinggi.',
    everydayAnalogy:
      'Seperti lilin padat yang dicairkan lalu disuling: PP tidak mengandung zat berbahaya seperti klorin, sehingga uapnya bersih dan tidak merusak dinding baja mesin.',
    physicalTraits: [
      'Agak kaku namun tidak mudah retak saat ditekan.',
      'Permukaannya terasa licin dan sedikit mengilap atau buram (transparan keruh).',
      'Tahan terhadap air panas (sering dipakai untuk wadah makanan hangat atau gelas minuman).',
      'Di bagian bawah kemasan biasanya tercetak segitiga dengan angka 5 dan tulisan "PP".',
    ],
    householdExamples: [
      'Gelas plastik minuman es teh / air mineral cup',
      'Ember cat atau gayung kamar mandi berbahan kuat',
      'Wadah makanan take-away / kotak makan plastik bening kaku',
      'Sedotan plastik, tutup botol minuman bersoda, dan karung plastik anyaman',
      'Botol saus atau wadah yogurt',
    ],
    faspolImpactTitle: 'Menghasilkan Petasol Tinggi & Jernih',
    faspolImpactDetail:
      'PP adalah salah satu bahan baku favorit di Bank Sampah Banjarnegara. Setiap 100 kg plastik PP kering yang masuk reaktor FASPOL dapat menghasilkan sekitar 78–85 liter minyak Petasol dengan residu arang yang sangat sedikit.',
    chemicalElements: 'Karbon (C) + Hidrogen (H) — Hidrokarbon Murni',
    pyrolysisTemp: '430°C – 470°C',
    expectedYield: '78 – 85 Liter Petasol / 100 kg',
    alternativeHandling:
      'Selain masuk reaktor FASPOL, cacahan PP bersih juga bernilai jual untuk bijih plastik daur ulang.',
    sortingChecklist: [
      'Kosongkan sisa minuman atau kuah makanan agar tidak mengotori reaktor.',
      'Lepaskan stiker kertas atau tutup aluminium foil yang menempel di bibir gelas.',
      'Pastikan kondisi kering (kadar air di bawah 5%) sebelum dimasukkan ke karung setor.',
    ],
    commonMyth: {
      myth: 'Semua gelas plastik minuman pasti tidak laku atau hanya jadi sampah bakar.',
      fact: 'Gelas plastik PP justru bernilai tinggi di Bank Sampah Banjarnegara karena rendemen Petasol-nya paling stabil.',
    },
    imageUrl: BSB_EDUCATION_MEDIA.communitySorting,
  },
  {
    id: 'hdpe',
    codeNumber: '2',
    acronym: 'HDPE',
    fullName: 'High-Density Polyethylene (Polietilena Densitas Tinggi)',
    popularName: 'Plastik Tebal Padat (Jerigen, Botol Sabun, Tutup Botol)',
    eligibility: 'faspol',
    eligibilityLabel: 'Layak Mesin FASPOL · Bilangan Setana Tinggi',
    summary:
      'Plastik kode angka 2 yang memiliki susunan molekul rapat sehingga kuat, tebal, dan tidak tembus pandang. Sangat ideal diolah FASPOL menjadi Petasol.',
    plainExplanation:
      'Kata "High-Density" berarti kepadatan tinggi. Plastik HDPE punya struktur molekul yang tersusun rapat dan lurus seperti lidi yang diikat kencang. Karena tersusun dari rantai karbon dan hidrogen yang panjang serta rapat, HDPE saat diproses di mesin FASPOL menghasilkan cairan bahan bakar dengan daya bakar (Cetane Number) yang sangat bagus.',
    everydayAnalogy:
      'Jika PP itu gelas yang ringan, HDPE adalah "saudara kandungnya yang lebih kekar"—dipakai untuk botol sampo, jerigen oli, hingga galon susu yang tahan banting.',
    physicalTraits: [
      'Berwarna pekat atau buram (tidak bening seperti kaca).',
      'Dinding plastiknya tebal, keras, namun masih sedikit lentur dan tidak mudah pecah.',
      'Jika diketuk terdengar bunyi padat; permukaan tidak mudah sobek.',
      'Tercetak kode segitiga angka 2 dan tulisan "HDPE" atau "PE-HD" di dasar botol.',
    ],
    householdExamples: [
      'Botol sampo, botol deterjen cair, dan botol sabun cuci',
      'Jerigen minyak goreng, jerigen oli, dan botol pelumas bekas',
      'Tutup botol air mineral (botolnya PET, tetapi tutup kerasnya sering HDPE/PP!)',
      'Galon air warna biru keras tertentu atau wadah kosmetik tebal',
      'Keranjang buah/sayur plastik tebal',
    ],
    faspolImpactTitle: 'Fraksi Diesel Berkualitas (Setara Solar CN 54)',
    faspolImpactDetail:
      'Botol HDPE bekas oli atau deterjen sering ditolak pabrik daur ulang makanan karena bau dan kontaminasi kimia. Di mesin FASPOL, botol HDPE justru sangat efisien diurai secara termal menjadi bahan bakar Petasol jernih dengan kerak minimal.',
    chemicalElements: 'Karbon (C) + Hidrogen (H) — Rantai Lurus Rapat',
    pyrolysisTemp: '440°C – 480°C',
    expectedYield: '75 – 84 Liter Petasol / 100 kg',
    alternativeHandling:
      'HDPE warna bersih dapat dicacah untuk bahan pot atau pipa non-pangan; HDPE bekas oli paling tepat masuk FASPOL.',
    sortingChecklist: [
      'Tiriskan sisa cairan sabun atau oli hingga benar-benar habis.',
      'Pisahkan botol bening (PET) dari tutupnya yang keras (HDPE/PP).',
      'Remukkan atau cacah agar tidak memakan ruang saat ditimbang dan diumpankan.',
    ],
    commonMyth: {
      myth: 'Botol bekas oli atau deterjen tidak bisa dimanfaatkan lagi karena kotor dan berminyak.',
      fact: 'Setelah ditiriskan, botol HDPE bekas oli tetap bisa diolah mesin FASPOL menjadi Petasol yang aman untuk mesin diesel pertanian.',
    },
    imageUrl: BSB_EDUCATION_MEDIA.petasolFuel,
  },
  {
    id: 'ldpe',
    codeNumber: '4',
    acronym: 'LDPE / PE',
    fullName: 'Low-Density Polyethylene (Polietilena Densitas Rendah)',
    popularName: 'Plastik Lemas & Lentur (Kantong Kresek, Plastik Mulsa Tani)',
    eligibility: 'faspol',
    eligibilityLabel: 'Layak Mesin FASPOL · Solusi Sampah Kresek & Mulsa',
    summary:
      'Plastik kode angka 4 yang tipis, lentur, dan mudah mulur. Meski sering diabaikan pelapak biasa, LDPE sangat efektif diolah FASPOL menjadi Petasol.',
    plainExplanation:
      'Berbeda dengan HDPE yang padat dan kaku, LDPE ("Low-Density" = kepadatan rendah) punya cabang-cabang molekul yang membuatnya terasa lemas, ringan, dan mudah ditarik. Karena tipis dan ringan, pemulung biasa sering enggan mengambil kantong kresek atau plastik mulsa pertanian. Padahal di mesin FASPOL, unsur kimianya sama-sama murni hidrokarbon seperti HDPE!',
    everydayAnalogy:
      'Kresek dan mulsa tani itu ibarat lembaran kain tipis dari minyak bumi: susah dijual kiloan ke pelapak biasa, tapi di mesin FASPOL bisa "dicairkan kembali" jadi bahan bakar traktor petani.',
    physicalTraits: [
      'Tipis, fleksibel, lembut, dan mudah diremas atau dilipat.',
      'Jika ditarik perlahan terasa agak melar sebelum putus.',
      'Permukaan agak licin (tidak berbunyi gemerisik keras seperti plastik PP tipis tertentu).',
      'Memiliki tanda segitiga angka 4 dengan tulisan "LDPE" atau "PE-LD".',
    ],
    householdExamples: [
      'Kantong plastik kresek belanja (berbagai warna)',
      'Plastik mulsa penutup tanah pertanian milik petani Banjarnegara',
      'Plastik pembungkus paket / bubble wrap / plastik es batu',
      'Botol kecap atau madu yang bisa dipencet lembut (squeeze bottle)',
      'Plastik pembungkus tisu atau popok kemasan luar',
    ],
    faspolImpactTitle: 'Mengubah Sampah Bernilai Rendah Jadi Energi Pertanian',
    faspolImpactDetail:
      'Inilah keunggulan sosial terbesar teknologi FASPOL di Banjarnegara: petani bisa menyetor plastik mulsa bekas pakai yang sudah dibersihkan dari tanah, lalu diolah menjadi Petasol untuk menggerakkan traktor dan pompa irigasi mereka sendiri.',
    chemicalElements: 'Karbon (C) + Hidrogen (H) — Rantai Bercabang',
    pyrolysisTemp: '410°C – 455°C',
    expectedYield: '70 – 80 Liter Petasol / 100 kg',
    alternativeHandling:
      'Sangat sulit didaur ulang mekanis menjadi produk bernilai tinggi jika kotor; pirolisis FASPOL adalah solusi paling ekonomis.',
    sortingChecklist: [
      'Kibaskan atau cuci tanah/lumpur yang menempel pada plastik mulsa pertanian.',
      'Jemur hingga kering di bawah sinar matahari agar kadar air < 5%.',
      'Jangan campur dengan kertas struk belanja atau sisa makanan di dalam kresek.',
    ],
    commonMyth: {
      myth: 'Kantong kresek dan plastik mulsa pertanian hanya bisa dibuang ke TPA atau dibakar terbuka.',
      fact: 'Membakar kresek di ruang terbuka menghasilkan asap beracun, sedangkan mengolahnya di reaktor tertutup FASPOL mengubahnya menjadi bahan bakar bersih CN 54.',
    },
    imageUrl: BSB_EDUCATION_MEDIA.faspolReactor,
  },
  {
    id: 'pet',
    codeNumber: '1',
    acronym: 'PET / PETE',
    fullName: 'Polyethylene Terephthalate (Polietilena Tereftalat)',
    popularName: 'Botol Minuman Bening Sekali Pakai (Botol Air Mineral & Soda)',
    eligibility: 'non_faspol',
    eligibilityLabel: 'Dipisah (Non-FASPOL) · Masuk Daur Ulang Mekanik',
    summary:
      'Plastik kode angka 1 yang sangat bening seperti kaca. HARUS DIPISAHKAN dari mesin FASPOL karena dapat membentuk lilin penyumbat pipa kondensor.',
    plainExplanation:
      'Banyak warga mengira botol air mineral bening bisa dimasukkan ke mesin pembuat BBM. Padahal secara kimia, PET tidak hanya berisi Karbon dan Hidrogen, tetapi juga mengandung gugus Oksigen (asam tereftalat). Ketika dipanaskan dalam suhu tinggi FASPOL, kandungan oksigen itu berubah menjadi padatan mirip lilin putih/kuning yang menyumbat pipa pendingin mesin!',
    everydayAnalogy:
      'Ibarat memasukkan gula ke mesin kopi yang salah: alih-alih menjadi cairan jernih, uap PET justru membeku menjadi kerak lilin keras yang membuat mesin mampet.',
    physicalTraits: [
      'Sangat bening (jernih seperti kaca) atau berwarna biru muda/hijau bening transparan.',
      'Permukaan halus, agak kaku namun bisa penyok jika diremas.',
      'Di bagian dasar botol biasanya ada titik tonjolan kecil (bekas cetakan) dan segitiga angka 1 bertuliskan "PET" atau "PETE".',
    ],
    householdExamples: [
      'Botol air mineral kemasan (ukuran 330 ml, 600 ml, 1.5 liter)',
      'Botol teh kemasan, jus, dan minuman bersoda bening',
      'Botol minyak goreng kemasan bening tertentu',
      'Wadah mika bening tipis pembungkus buah atau kue (sebagian besar PET)',
    ],
    faspolImpactTitle: 'Risiko Penyumbatan Pipa Kondensor oleh Lilin',
    faspolImpactDetail:
      'Di dalam reaktor FASPOL, PET menghasilkan uap asam tereftalat yang mengeras menjadi padatan lilin (wax) saat melewati kondensor dingin. Selain merusak aliran produksi, botol PET sebenarnya punya harga jual sangat bagus jika didaur ulang mekanis menjadi serat baju (dacron) atau botol baru.',
    chemicalElements: 'Karbon (C) + Hidrogen (H) + Oksigen (O)',
    pyrolysisTemp: 'Tidak Disarankan untuk FASPOL',
    expectedYield: '0 L (Dipisah ke Mitra Daur Ulang Mekanik)',
    alternativeHandling:
      'Dikumpulkan terpisah di Bank Sampah untuk dijual langsung ke industri pencacahan PET (bernilai ekonomis tinggi sebagai bijih/flake daur ulang).',
    sortingChecklist: [
      'Pisahkan botol PET dari tutupnya (tutupnya kode 2 HDPE / kode 5 PP bisa masuk FASPOL!).',
      'Kosongkan sisa air dan remukkan botol agar hemat tempat.',
      'Lepaskan label plastik pembungkus badan botol jika berbahan PVC.',
    ],
    commonMyth: {
      myth: 'Karena botol air mineral paling banyak jumlahnya, botol ini yang paling bagus untuk mesin BBM.',
      fact: 'Justru terbalik! Botol PET harus dipisah untuk didaur ulang mekanis, sementara tutup botol dan kresek/gelas PP yang masuk ke mesin FASPOL.',
    },
    imageUrl: BSB_EDUCATION_MEDIA.derivativeCrafts,
  },
  {
    id: 'pvc',
    codeNumber: '3',
    acronym: 'PVC',
    fullName: 'Polyvinyl Chloride (Polivinil Klorida)',
    popularName: 'Pipa Paralon, Selang Air, Kulit Kabel & Label Botol Mengilap',
    eligibility: 'non_faspol',
    eligibilityLabel: 'Dilarang Keras Masuk FASPOL · Mengandung Klorin Korosif',
    summary:
      'Plastik kode angka 3 yang keras atau kenyal tahan cuaca. SANGAT BERBAHAYA bagi mesin FASPOL karena melepaskan gas asam klorida (HCl) yang mengikis baja.',
    plainExplanation:
      'Separuh lebih dari berat plastik PVC terdiri dari zat Klorin (Cl). Klorin ini berguna membuat pipa air tahan puluhan tahun di tanah. Namun jika PVC ikut masuk ke dalam reaktor panas 450°C, klorin tersebut berubah menjadi gas asam klorida (HCl) — sejenis asam kuat yang langsung melubangi pipa stainless steel reaktor dan mencemari Petasol menjadi asam berbahaya.',
    everydayAnalogy:
      'Memasukkan PVC ke mesin FASPOL sama seperti menuangkan air aki/asam kuat ke dalam mesin motor: logam reaktor akan cepat berkarat dan rusak parah.',
    physicalTraits: [
      'Ada dua wujud utama: kaku sangat keras (pipa paralon) atau lentur berat dan mengilap (selang, kulit kabel, shrink wrap).',
      'Jika dibakar sedikit berbau tajam menyengat (jangan dihirup!).',
      'Sering dipakai sebagai plastik segel/label ketat yang membungkus botol minuman.',
      'Bertanda segitiga angka 3 dengan tulisan "PVC" atau "V".',
    ],
    householdExamples: [
      'Potongan pipa air / paralon bangunan',
      'Selang air taman dan isolasi / selongsong kabel listrik',
      'Plastik mika pembungkus kaku atau label shrink-sleeve botol minuman',
      'Taplak meja plastik tebal, jas hujan PVC, atau mainan karet keras',
    ],
    faspolImpactTitle: 'Bahaya Gas Asam Klorida (HCl) Korosif',
    faspolImpactDetail:
      'Kandungan ~56% klorin pada PVC akan bereaksi dengan uap hidrogen membentuk gas HCl saat pirolisis. Gas ini bersifat sangat korosif terhadap dinding reaktor dan kondensor, sekaligus merusak kualitas bahan bakar Petasol dan membahayakan keselamatan operator.',
    chemicalElements: 'Karbon (C) + Hidrogen (H) + Klorin (Cl ~56%)',
    pyrolysisTemp: 'TERLARANG (Melepas Gas HCl > 250°C)',
    expectedYield: '0 L (Harus Disingkirkan Total)',
    alternativeHandling:
      'Pipa PVC bekas disalurkan ke pengepul material bangunan/daur ulang khusus PVC atau dimanfaatkan kembali untuk kerajinan dan rak tanam hidroponik.',
    sortingChecklist: [
      'Periksa label pembungkus botol—jika terasa menyusut ketat dan mengilap, kupas sebelum botol atau tutupnya diolah.',
      'Jangan pernah mencampur potongan selang atau kabel ke karung plastik kresek/ember.',
      'Tandai khusus limbah pipa bangunan agar tidak tercampur saat pencacahan.',
    ],
    commonMyth: {
      myth: 'Sedikit potongan kabel atau segel botol tidak akan berpengaruh pada mesin berbahan baja.',
      fact: 'Bahkan persentase kecil PVC sudah cukup memicu korosi asam pada pipa kondensor dan mencemari seluruh satu batch (50–100 kg) Petasol.',
    },
  },
  {
    id: 'ps',
    codeNumber: '6',
    acronym: 'PS',
    fullName: 'Polystyrene (Polistirena)',
    popularName: 'Styrofoam Wadah Makanan, Sendok Plastik Kaku Mudah Patah',
    eligibility: 'non_faspol',
    eligibilityLabel: 'Dipisah (Non-FASPOL Standar) · Perlu Penanganan Khusus',
    summary:
      'Plastik kode angka 6 berbentuk busa putih ringan (Styrofoam) atau plastik kaku getas yang berbunyi nyaring dan mudah patah.',
    plainExplanation:
      'Polystyrene memiliki struktur cincin aromatik (stirena) yang berbeda dari rantai lurus PP dan HDPE. Jika masuk dalam jumlah banyak ke reaktor solar FASPOL standar, hasil cairannya cenderung menghasilkan senyawa aromatik pekat (mirip bensin/toluena dan kerak hitam) yang menurunkan angka setana (CN) bahan bakar diesel Petasol.',
    everydayAnalogy:
      'Jika PP dan HDPE menghasilkan cairan setara solar bersih, PS lebih mirip cat atau tiner kental yang bisa mengganggu kemurnian Petasol.',
    physicalTraits: [
      'Versi busa (EPS): sangat ringan, berwarna putih, mudah remuk menjadi butiran kecil (Styrofoam).',
      'Versi kaku: keras tetapi rapuh/getas—jika ditekuk langsung patah dengan bunyi "klak".',
      'Bertanda segitiga angka 6 dengan tulisan "PS".',
    ],
    householdExamples: [
      'Kotak makanan Styrofoam dan gabus pelindung barang elektronik',
      'Sendok/garpu plastik kaku warna putih susu yang mudah patah',
      'Wadah CD/kaset transparan kaku dan beberapa jenis gelas sekali pakai tipis rapuh',
    ],
    faspolImpactTitle: 'Menurunkan Bilangan Setana & Meninggalkan Jelaga',
    faspolImpactDetail:
      'Di Bank Sampah Banjarnegara, fraksi PS dipisahkan dari umpan utama FASPOL agar kualitas Petasol tetap konsisten memenuhi standar uji laboratorium BRIN (Cetane Number 54) dan aman bagi mesin traktor.',
    chemicalElements: 'Karbon (C) + Hidrogen (H) — Cincin Aromatik Stirena',
    pyrolysisTemp: 'Dipisahkan dari Batch Solar Petasol',
    expectedYield: 'Dipisah untuk Pengolahan Khusus / Lem Ramah Lingkungan',
    alternativeHandling:
      'Gabus Styrofoam bersih dapat didaur ulang menjadi bahan pengisi bata ringan, pot semen-gabus, atau disalurkan ke mitra daur ulang EPS.',
    sortingChecklist: [
      'Pisahkan kotak Styrofoam dari gelas plastik PP saat membersihkan sampah acara/hajatan.',
      'Jangan remukkan gabus Styrofoam bercampur cacahan plastik karena serbuknya sulit dipisahkan.',
    ],
    commonMyth: {
      myth: 'Sendok plastik putih sama bahannya dengan gelas plastik es teh.',
      fact: 'Banyak sendok plastik sekali pakai yang rapuh berbahan PS (kode 6), berbeda dengan gelas minuman lentur berbahan PP (kode 5).',
    },
  },
  {
    id: 'multilayer',
    codeNumber: '7',
    acronym: 'Kode 7 · Multilayer',
    fullName: 'Other / Multilayer Sachet (Lapisan Campuran Foil & Plastik)',
    popularName: 'Kemasan Sachet Kopi, Deterjen Bubuk & Bungkus Mie Instan',
    eligibility: 'non_faspol',
    eligibilityLabel: 'Dipisah (Non-FASPOL) · Ecobrick / Kerajinan / RDF',
    summary:
      'Kemasan berlapis-lapis yang menggabungkan plastik, lem perekat, dan aluminium foil logam. Tidak dapat menghasilkan Petasol murni di mesin FASPOL.',
    plainExplanation:
      'Coba lihat bagian dalam bungkus kopi sachet atau keripik kemasan yang mengilap keperakan. Itu bukan plastik murni, melainkan gabungan 3 sampai 7 lapisan tipis berbeda (ada PET, aluminium foil logam, lem perekat, dan tinta). Karena lapisan logam aluminium tidak bisa menguap menjadi minyak, sisa logam dan perekatnya hanya mengotori tungku reaktor.',
    everydayAnalogy:
      'Seperti roti lapis yang direkatkan permanen dengan kertas timah: bagian logamnya tidak bisa meleleh jadi minyak dan justru meninggalkan kerak abu di panci.',
    physicalTraits: [
      'Bagian dalam mengilap seperti cermin/perak (aluminium foil) atau berlapis-lapis tebal.',
      'Sulit robek rapi dan sering kembali rata saat diremas.',
      'Bertanda segitiga angka 7 ("OTHER") atau tidak memiliki kode sama sekali.',
    ],
    householdExamples: [
      'Bungkus kopi sachet, susu bubuk, dan bumbu dapur sachet',
      'Kemasan deterjen bubuk, pewangi pakaian, dan sabun isi ulang berlapis foil',
      'Bungkus keripik/snack bagian dalam perak dan kemasan mie instan metalik',
    ],
    faspolImpactTitle: 'Meninggalkan Residu Logam & Lem di Tungku',
    faspolImpactDetail:
      'Kandungan aluminium foil dan lapisan PET/lem pada sachet tidak terkonversi menjadi fraksi diesel Petasol. Sebaliknya, abu logam dapat menurunkan efisiensi perpindahan panas reaktor dan bercampur dengan residu karbon.',
    chemicalElements: 'Campuran Polimer + Aluminium Foil (Al) + Perekat',
    pyrolysisTemp: 'Tidak Cocok untuk Pirolisis Petasol',
    expectedYield: '0 L (Diolah Jadi Ecobrick / Kerajinan / Bahan Bakar Semen RDF)',
    alternativeHandling:
      'Dimanfaatkan warga Banjarnegara sebagai bahan kerajinan tas/tikar anyaman sachet, isian Ecobrick, atau dikirim ke fasilitas RDF (Refuse-Derived Fuel) industri semen.',
    sortingChecklist: [
      'Gunting dan bersihkan sisa kopi/susu/sabun jika ingin dijadikan bahan kerajinan atau ecobrick.',
      'Pisahkan bungkus sachet dari kantong kresek (LDPE) yang membungkusnya.',
    ],
    commonMyth: {
      myth: 'Karena kemasan sachet terasa seperti plastik fleksibel, boleh dicampur bersama kantong kresek.',
      fact: 'Kresek murni (LDPE) langsung masuk FASPOL jadi Petasol, sedangkan sachet berlapis logam harus dipisahkan agar hasil Petasol tetap bening.',
    },
  },
  {
    id: 'organik',
    codeNumber: 'ORG',
    acronym: 'Organik',
    fullName: 'Sampah Organik Basah & Sisa Pangan',
    popularName: 'Sisa Sayur, Kulit Buah, Nasi Basi, Daun & Ampas Dapur',
    eligibility: 'non_faspol',
    eligibilityLabel: 'Non-Plastik · Masuk Unit Kompos & Budidaya Maggot BSF',
    summary:
      'Sampah hayati basah dari dapur dan kebun. Tidak mengandung plastik hidrokarbon dan berkadar air tinggi, sehingga diolah menjadi kompos atau pakan maggot.',
    plainExplanation:
      'Mesin FASPOL bekerja dengan prinsip memanaskan plastik kering pada suhu 450°C. Sampah organik seperti kulit pisang atau sisa sayur sebagian besar berisi air (70–85%) dan serat tumbuhan, bukan rantai minyak plastik. Jika sampah basah ikut masuk, panas tungku habis hanya untuk menguapkan air dan tidak menghasilkan Petasol.',
    everydayAnalogy:
      'Memasukkan sayur basah ke mesin pengolah plastik itu seperti memasukkan daun basah ke penggorengan minyak panas: hanya muncul uap air dan asap, bukan bahan bakar.',
    physicalTraits: [
      'Basah, lembek, mudah membusuk dalam 1–2 hari, dan berasal dari makhluk hidup.',
      'Mengeluarkan aroma fermentasi jika dibiarkan tertutup lama.',
    ],
    householdExamples: [
      'Potongan sayur, kulit buah, ampas kelapa, dan sisa makanan rumah tangga',
      'Daun kering/basah halaman, ranting kecil, dan ampas kopi/teh',
    ],
    faspolImpactTitle: 'Menurunkan Suhu Reaktor & Merusak Kualitas Minyak',
    faspolImpactDetail:
      'Syarat masuk umpan FASPOL adalah kadar air di bawah 5%. Sampah organik wajib dipilah sejak dari dapur agar tidak membasahi plastik PP/HDPE/LDPE di tempat sampah yang sama.',
    chemicalElements: 'Air (H₂O) + Selulosa + Senyawa Hayati',
    pyrolysisTemp: 'Tidak Masuk Reaktor FASPOL',
    expectedYield: 'Pupuk Kompos Organik / Biomassa Maggot BSF',
    alternativeHandling:
      'Diolah menjadi kompos penyubur tanaman atau pakan budidaya Maggot Black Soldier Fly (BSF) yang bernilai ekonomi untuk pakan ternak dan ikan.',
    sortingChecklist: [
      'Sediakan minimal 2 tempat sampah terpisah di dapur: Wadah Basah (Organik) dan Wadah Kering (Plastik).',
      'Jangan membungkus sampah sayur basah lalu menyetorkannya ke karung plastik bahan baku FASPOL.',
    ],
    commonMyth: {
      myth: 'Nanti di bank sampah semua sampah akan dicuci ulang jadi tidak masalah dicampur di rumah.',
      fact: 'Pemilahan dari dapur menjaga plastik tetap bersih dan kering, menghemat air pencucian, serta mempercepat produksi Petasol warga.',
    },
  },
];

export const GLOSSARY_TERMS: GlossaryTerm[] = [
  {
    id: 'faspol',
    term: 'FASPOL (Fast Pyrolysis)',
    shortTag: 'Teknologi Reaktor Utama',
    category: 'mesin',
    categoryLabel: 'Teknologi & Mesin',
    simpleDefinition:
      'Mesin pengolah sampah plastik berkecepatan tinggi yang mengubah plastik kering menjadi uap minyak lalu didinginkan menjadi bahan bakar cair setara solar.',
    everydayAnalogy:
      'Bayangkan seperti ketel suling raksasa berbahan stainless steel tertutup rapat: plastik tidak dibakar jadi abu, melainkan "dimasak tanpa udara" sampai menguap lalu diembunkan jadi BBM.',
    whyItMatters:
      'Membantu daerah seperti Banjarnegara mengurangi timbunan sampah plastik bernilai rendah (kresek, mulsa, gelas) sekaligus menyediakan energi bagi petani dan nelayan.',
    relatedPolymerIds: ['pp', 'hdpe', 'ldpe'],
  },
  {
    id: 'pirolisis',
    term: 'Pirolisis (Pyrolysis)',
    shortTag: 'Proses Kimia Inti',
    category: 'mesin',
    categoryLabel: 'Teknologi & Mesin',
    simpleDefinition:
      'Proses pemanasan bahan organik/plastik pada suhu sangat tinggi (420°C–480°C) di dalam ruang yang benar-benar kedap oksigen (tanpa udara).',
    everydayAnalogy:
      'Jika kayu dibakar di tempat terbuka ada oksigen, kayu jadi api dan abu. Jika kayu atau plastik dipanaskan di ruang tertutup tanpa oksigen, benda itu tidak menyala api melainkan memecah diri menjadi uap minyak dan arang.',
    whyItMatters:
      'Karena tanpa pembakaran langsung, emisi asap berbahaya ditekan seminimal mungkin dan energi dari plastik tersimpan kembali dalam bentuk bahan bakar cair.',
    relatedPolymerIds: ['pp', 'hdpe', 'ldpe'],
  },
  {
    id: 'petasol',
    term: 'Petasol',
    shortTag: 'BBM Alternatif Setara Solar',
    category: 'bbm',
    categoryLabel: 'Bahan Bakar & Uji Mutu',
    simpleDefinition:
      'Bahan bakar cair hasil pengolahan sampah plastik melalui mesin FASPOL di Bank Sampah Banjarnegara yang memiliki sifat pembakaran setara solar komersial.',
    everydayAnalogy:
      'Ibarat solar hasil daur ulang sampah plastik: warnanya kuning keemasan jernih dan bisa langsung menggerakkan traktor sawah, genset, atau perahu nelayan.',
    whyItMatters:
      'Telah diuji bersama BRIN dan Baperlitbang Kabupaten Banjarnegara sehingga aman dan bertenaga bagi mesin diesel masyarakat.',
    relatedPolymerIds: ['pp', 'hdpe', 'ldpe'],
  },
  {
    id: 'cetane-54',
    term: 'Cetane Number (CN 54)',
    shortTag: 'Angka Mutu Solar',
    category: 'bbm',
    categoryLabel: 'Bahan Bakar & Uji Mutu',
    simpleDefinition:
      'Ukuran seberapa cepat dan bersih bahan bakar diesel menyala saat dikompresi di dalam mesin. Semakin tinggi angkanya, semakin halus dan bertenaga kerja mesin.',
    everydayAnalogy:
      'Kalau bensin diukur dengan Oktan (RON 90/92), maka solar diukur dengan Cetane Number (CN). Solar standar biasanya CN 48, sedangkan Petasol hasil uji laboratorium BRIN mencapai CN 54!',
    whyItMatters:
      'CN 54 berarti pembakaran di traktor petani lebih sempurna, tarikan mesin enteng, dan asap jelaga hitam jauh berkurang.',
  },
  {
    id: 'kondensor',
    term: 'Kondensor & Pendingin Air',
    shortTag: 'Pengubah Uap Jadi Cair',
    category: 'mesin',
    categoryLabel: 'Teknologi & Mesin',
    simpleDefinition:
      'Rangkaian pipa berpendingin air sirkulasi yang bertugas mendinginkan uap plastik panas dari reaktor agar mengembun menjadi cairan Petasol.',
    everydayAnalogy:
      'Sama persis seperti embun air yang menempel di tutup panci saat merebus air: uap panas menyentuh dinding dingin lalu menetes turun menjadi cairan.',
    whyItMatters:
      'Jika plastik PET (kode 1) ikut masuk, uap PET membeku di dalam kondensor menjadi lilin padat dan menyumbat aliran tetesan Petasol.',
    relatedPolymerIds: ['pet'],
  },
  {
    id: 'destilasi',
    term: 'Destilasi Bertingkat',
    shortTag: 'Pemisah Fraksi BBM',
    category: 'mesin',
    categoryLabel: 'Teknologi & Mesin',
    simpleDefinition:
      'Teknik memisahkan uap minyak berdasarkan titik didihnya sehingga fraksi berat/solar (Petasol) terpisah rapi dari fraksi gas yang sangat ringan.',
    everydayAnalogy:
      'Seperti menyaring campuran bahan dengan suhu bertahap: uap yang berat mengembun lebih dulu menjadi cairan solar di kolom pertama, sementara gas sangat ringan dialirkan kembali.',
    whyItMatters:
      'Menghasilkan Petasol yang stabil titik nyalanya dan tidak tercampur uap air atau fraksi terlalu ringan.',
  },
  {
    id: 'hidrokarbon',
    term: 'Rantai Hidrokarbon (C & H)',
    shortTag: 'Unsur Pembentuk BBM',
    category: 'polimer',
    categoryLabel: 'Ilmu Polimer Sederhana',
    simpleDefinition:
      'Senyawa kimia yang hanya tersusun dari dua atom utama: Karbon (C) dan Hidrogen (H). Plastik PP, HDPE, dan LDPE tersusun dari rantai hidrokarbon murni.',
    everydayAnalogy:
      'Minyak bumi, solar, dan plastik PP/HDPE/LDPE ibarat kalung manik-manik yang terbuat dari bahan sama—hanya panjang rantainya yang berbeda. Pirolisis memotong kalung panjang (plastik) menjadi kalung sedang (solar Petasol).',
    whyItMatters:
      'Plastik yang mengandung unsur tambahan selain C dan H (seperti Klorin pada PVC atau Oksigen pada PET) tidak bisa menghasilkan Petasol murni dengan aman.',
    relatedPolymerIds: ['pp', 'hdpe', 'ldpe', 'pet', 'pvc'],
  },
  {
    id: 'klorin-hcl',
    term: 'Klorin & Gas Asam Klorida (HCl)',
    shortTag: 'Risiko Kontaminan PVC',
    category: 'polimer',
    categoryLabel: 'Ilmu Polimer Sederhana',
    simpleDefinition:
      'Unsur kimia di dalam plastik PVC (kode 3) yang saat dipanaskan berubah menjadi gas asam kuat pemicu karat/korosi hebat pada logam reaktor.',
    everydayAnalogy:
      'Mirip uap pembersih keramik berkekuatan tinggi yang mengikis besi jika terkena terus-menerus dalam suhu panas.',
    whyItMatters:
      'Menjelaskan mengapa pipa paralon, kabel, dan segel botol PVC wajib dipisahkan 100% sebelum plastik masuk ruang pencacahan.',
    relatedPolymerIds: ['pvc'],
  },
  {
    id: 'rendemen',
    term: 'Rendemen Konversi',
    shortTag: 'Efisiensi Output BBM',
    category: 'bbm',
    categoryLabel: 'Bahan Bakar & Uji Mutu',
    simpleDefinition:
      'Perbandingan jumlah bahan bakar Petasol yang berhasil dihasilkan dari sejumlah berat sampah plastik kering yang dimasukkan ke reaktor.',
    everydayAnalogy:
      'Seperti memeras 10 kg kelapa dan melihat berapa liter santan yang keluar. Pada mesin FASPOL dengan plastik PP/HDPE/LDPE kering, 100 kg plastik menghasilkan 75–85 liter Petasol.',
    whyItMatters:
      'Kadar air (<5%) dan kebersihan pemilahan sangat menentukan apakah rendemen bisa mencapai 85 liter atau justru turun drastis.',
    relatedPolymerIds: ['pp', 'hdpe', 'ldpe'],
  },
  {
    id: 'residu-karbon',
    term: 'Residu Karbon (Arang Pirolisis)',
    shortTag: 'Produk Turunan Briket',
    category: 'bbm',
    categoryLabel: 'Bahan Bakar & Uji Mutu',
    simpleDefinition:
      'Sisa padatan hitam menyerupai arang halus (~8–10% dari berat plastik awal) yang tertinggal di dasar reaktor setelah semua uap minyak menguap.',
    everydayAnalogy:
      'Sama seperti arang sisa pembakaran kayu tanpa udara, residu ini tidak dibuang sia-sia melainkan dicetak ulang menjadi briket pemanas atau bahan campuran eco-paving.',
    whyItMatters:
      'Memastikan konsep ekonomi sirkular tanpa limbah: hampir 100% material yang masuk reaktor termanfaatkan.',
  },
];

export const SORTING_GAME_ITEMS: SortingItem[] = [
  {
    id: 'sort-pp',
    name: 'Gelas Plastik Minuman & Ember Bekas (PP)',
    polymerCode: 'Kode 5 · PP',
    polymerGuideId: 'pp',
    exampleText: 'Polipropilena bersih dan kering',
    beginnerHint:
      'Kode 5 adalah PP (Polypropylene). Unsur kimianya hanya Karbon dan Hidrogen tanpa klorin.',
    targetCategory: 'faspol',
    technicalReason:
      'Polipropilena (PP) memiliki rantai hidrokarbon ideal tanpa klorin sehingga menghasilkan fraksi minyak Petasol tinggi (hingga 80–85% berat).',
  },
  {
    id: 'sort-hdpe',
    name: 'Jerigen Bekas & Tutup Botol Keras (HDPE)',
    polymerCode: 'Kode 2 · HDPE',
    polymerGuideId: 'hdpe',
    exampleText: 'Polietilena densitas tinggi',
    beginnerHint:
      'Kode 2 adalah HDPE (High-Density Polyethylene). Rantainya rapat, padat, dan murni hidrokarbon.',
    targetCategory: 'faspol',
    technicalReason:
      'HDPE menghasilkan bahan bakar cair dengan bilangan setana tinggi dan sedikit residu arang saat diproses pada suhu pirolisis 420–480°C.',
  },
  {
    id: 'sort-pe',
    name: 'Kantong Plastik Kresek & Plastik Mulsa Pertanian (LDPE/PE)',
    polymerCode: 'Kode 4 · LDPE',
    polymerGuideId: 'ldpe',
    exampleText: 'Film plastik fleksibel yang sudah bersih',
    beginnerHint:
      'Kode 4 adalah LDPE (Low-Density Polyethylene). Meski tipis dan lemas, susunan kimianya tetap murni hidrokarbon.',
    targetCategory: 'faspol',
    technicalReason:
      'Plastik PE/LDPE sering tidak laku di pelapak konvensional, namun justru sangat efektif dikonversi mesin FASPOL menjadi Petasol.',
  },
  {
    id: 'sort-pet',
    name: 'Botol Air Mineral Bening (PET)',
    polymerCode: 'Kode 1 · PET',
    polymerGuideId: 'pet',
    exampleText: 'Polietilena tereftalat',
    beginnerHint:
      'Kode 1 adalah PET. Mengandung gugus oksigen (asam tereftalat) dan bernilai tinggi untuk daur ulang mekanik.',
    targetCategory: 'non_faspol',
    technicalReason:
      'PET mengandung gugus oksigen (asam tereftalat) yang dapat membentuk lilin padat penyumbat pipa kondensor. PET lebih bernilai jika dijual ke industri daur ulang mekanik.',
  },
  {
    id: 'sort-pvc',
    name: 'Potongan Pipa Air & Selongsong Kabel (PVC)',
    polymerCode: 'Kode 3 · PVC',
    polymerGuideId: 'pvc',
    exampleText: 'Polivinil klorida',
    beginnerHint:
      'Kode 3 adalah PVC. Lebih dari separuh beratnya mengandung zat Klorin (Cl).',
    targetCategory: 'non_faspol',
    technicalReason:
      'PVC mengandung unsur klorin (~56%) yang saat dipanaskan membentuk gas asam klorida (HCl) korosif dan merusak komponen baja reaktor FASPOL.',
  },
  {
    id: 'sort-organic',
    name: 'Sisa Sayur, Kulit Buah & Daun Basah (Organik)',
    polymerCode: 'Non-Plastik · Organik',
    polymerGuideId: 'organik',
    exampleText: 'Sampah basah rumah tangga',
    beginnerHint:
      'Sampah dapur basah berkadar air 70–85% dan tidak memiliki rantai polimer plastik.',
    targetCategory: 'non_faspol',
    technicalReason:
      'Kadar air tinggi menurunkan suhu reaktor dan tidak mengandung polimer hidrokarbon. Sampah organik diolah di unit kompos atau budidaya maggot.',
  },
  {
    id: 'sort-sachet',
    name: 'Kemasan Sachet Aluminium Foil Berlapis',
    polymerCode: 'Kode 7 · Multilayer',
    polymerGuideId: 'multilayer',
    exampleText: 'Lapisan campuran plastik + foil logam',
    beginnerHint:
      'Sachet kopi atau deterjen mengandung lapisan tipis logam aluminium dan perekat.',
    targetCategory: 'non_faspol',
    technicalReason:
      'Kandungan aluminium foil dan perekat tidak terurai menjadi fraksi solar murni serta meninggalkan residu logam di dalam tungku.',
  },
  {
    id: 'sort-oilbottle',
    name: 'Botol Oli & Wadah Sabun Cair (HDPE Tebal)',
    polymerCode: 'Kode 2 · HDPE',
    polymerGuideId: 'hdpe',
    exampleText: 'Wadah HDPE yang telah ditiriskan',
    beginnerHint:
      'Botol sabun/oli bertanda kode 2 (HDPE). Sulit didaur ulang jadi kemasan pangan, tapi aman diolah secara termal.',
    targetCategory: 'faspol',
    technicalReason:
      'Botol HDPE bekas pelumas sulit didaur ulang menjadi kemasan pangan, tetapi sangat efisien diubah menjadi bahan bakar diesel Petasol melalui FASPOL.',
  },
  {
    id: 'sort-ps',
    name: 'Kotak Makanan Styrofoam & Sendok Plastik Getas (PS)',
    polymerCode: 'Kode 6 · PS',
    polymerGuideId: 'ps',
    exampleText: 'Polistirena busa dan plastik kaku mudah patah',
    beginnerHint:
      'Kode 6 adalah PS (Polystyrene). Memiliki struktur cincin aromatik yang berbeda dari rantai PP/HDPE.',
    targetCategory: 'non_faspol',
    technicalReason:
      'Polistirena menghasilkan senyawa aromatik pekat dan jelaga yang dapat menurunkan bilangan setana Petasol, sehingga dipisah dari umpan standar FASPOL.',
  },
];

export const FASPOL_STAGES: FaspolStage[] = [
  {
    step: 1,
    title: 'Pemilahan, Pencacahan & Pengeringan',
    shortLabel: 'Pemilahan',
    temperature: '30°C (Ambien)',
    duration: '45 Menit',
    yieldNote: 'Fraksi PP, HDPE, & PE Murni',
    description:
      'Sampah plastik non-PET/non-PVC dipilah dari kontaminan organik, dicacah menjadi ukuran seragam 2–4 cm, dan dipastikan kering agar perpindahan panas optimal.',
    technicalDetails: [
      'Menghilangkan PVC (kode 3) dan PET (kode 1) untuk mencegah korosi HCl dan penyumbatan lilin kondensor.',
      'Kadar air dijaga di bawah 5% sebelum pengumpanan ke tabung reaktor.',
    ],
    relatedGlossaryIds: ['faspol', 'klorin-hcl'],
  },
  {
    step: 2,
    title: 'Pemanasan Pirolisis Tanpa Oksigen',
    shortLabel: 'Pirolisis',
    temperature: '420°C – 480°C',
    duration: '3 – 4 Jam',
    yieldNote: 'Perengkahan Rantai Polimer',
    description:
      'Plastik dipanaskan di dalam reaktor tertutup rapat tanpa oksigen (pirolisis) sehingga plastik tidak terbakar, melainkan menguap menjadi gas hidrokarbon.',
    technicalDetails: [
      'Reaktor stainless steel kedap udara mencegah pembakaran langsung menjadi abu.',
      'Gas non-terkondensasi disirkulasikan kembali sebagai bahan bakar pemanas awal.',
    ],
    relatedGlossaryIds: ['pirolisis', 'hidrokarbon'],
  },
  {
    step: 3,
    title: 'Kondensasi & Destilasi Bertingkat',
    shortLabel: 'Destilasi',
    temperature: '180°C → 60°C',
    duration: 'Kontinu',
    yieldNote: 'Pemisahan Fraksi Diesel',
    description:
      'Uap hidrokarbon dialirkan melewati kolom pemisah dan kondensor berpendingin air sirkulasi untuk menangkap fraksi cair setara solar dan memisahkan fraksi ringan.',
    technicalDetails: [
      'Pendinginan terkendali menghasilkan cairan jernih keemasan tanpa kerak berat.',
      'Residu karbon padat (~10%) ditampung untuk bahan baku briket dan eco-paving.',
    ],
    relatedGlossaryIds: ['kondensor', 'destilasi', 'residu-karbon'],
  },
  {
    step: 4,
    title: 'Pemurnian & Petasol Siap Pakai',
    shortLabel: 'Petasol CN 54',
    temperature: '28°C (Stabil)',
    duration: 'Siap Salur',
    yieldNote: '~0.75 – 0.85 L / kg Plastik',
    description:
      'Cairan hasil destilasi melewati tahap filtrasi akhir menjadi Petasol dengan Cetane Number 54 (hasil uji laboratorium BRIN), siap dipakai petani dan nelayan.',
    technicalDetails: [
      'Cetane Number 54 melampaui standar minimal solar komersial (CN 48).',
      'Teruji aman untuk traktor sawah, pompa air irigasi, genset, dan perahu nelayan.',
    ],
    relatedGlossaryIds: ['petasol', 'cetane-54', 'rendemen'],
  },
];
