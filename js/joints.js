// «Что-то беспокоит»: какие упражнения нагружают колено, плечо и поясницу и на что их мягче сменить.
// Чистые правила: ни экрана, ни дневника. Подстановку в план делает js/swap.js, экран лежит в js/screens/care.js.

/** Места: имя, что бережём, кто себя чувствует. */
export const ZONES = {
  knee: { name: 'Колено', what: 'колено', who: 'колено' },
  shoulder: { name: 'Плечо', what: 'плечо', who: 'плечо' },
  back: { name: 'Поясница', what: 'поясницу', who: 'поясница' },
};
export const PLACES = Object.keys(ZONES);

// Нагрузка на колено, плечо и поясницу: 0 почти нет, 1 немного, 2 заметно, 3 сильно.
// Колено: Song 2023 (35 упражнений), Powers 2014, Gullett 2009. Плечо: Noteboom 2024, McKenzie 2022, Kolber 2014.
// Поясница: Swinton 2011 и 2012, Fenwick 2009. Чего в работах нет, оценено нами по углу в суставе и длине рычага.
const TABLE = `
squat 313|squat_high 312|squat_pause 313|squat_tempo 312|squat_speed 212|squat_box 212|squat_front 212|squat_goblet 201|squat_air 100|squat_bag 212|hack 301|leg_press 201
leg_ext 200|leg_curl_lying 100|leg_curl_seated 100|leg_curl_standing 100|sissy 300|bulgarian 201|bulgarian_smith 201|lunge_back 201|lunge_walk 301|lunge_bag 312|step_up 101
calf 001|calf_press 000|calf_seated 000
deadlift 103|deadlift_pause 103|deadlift_knee 103|deadlift_speed 102|deadlift_deficit 103|deadlift_blocks 002|deadlift_snatch 113|rdl 003|rdl_bells 002|stiff 003|good_morning 013
hyper 002|hyper_glutes 001|hyper_reverse 001|hip_thrust 101|bridge 000|bridge_one 000|kickback 001|abduction 000|swing 012
bench 021|bench_medium 011|bench_pause 021|bench_tempo 021|bench_speed 021|bench_stop 021|bench_close 011|bench_board 011|bench_pins 011|bench_hold 011|bench_floor 010|bench_incline 020
bells_flat 010|bells_incline 010|press_machine 010|fly_machine 020|crossover 010|fly_incline 030|pushup 010|pushup_bench 010|dips 030
ohp 032|push_press 132|jerk 132|press_seated 021|press_smith 020|lateral 020|lateral_cable 010|rear_machine 010|face_pull 010|upright_row 030|front_raise 020|shrug_bells 001|shrug_bar 001|handstand 030|handstand_walk 030
pullup 020|pullup_assist 010|pullup_chest 030|hang 020|pulldown 010|pulldown_neutral 010|pulldown_under 010|row_bar 003|row_bell 001|row_chest 000|row_tbar 002|row_cable 001|row_machine 000|pullover 020|ring_row 010
curl 001|curl_bells 000|hammer 000|curl_reverse 000|curl_incline 020|preacher 000|curl_cable 000|curl_drag 011|curl_concentration 000|pushdown 000|triceps_over 020|skull 010
plank 010|plank_side 010|plank_taps 010|crunch_cable 001|crunch 001|situp 002|leg_raise 012|knee_raise 011|toes_bar 022|hollow 001|dead_bug 000
clean 213|clean_power 112|clean_hang 212|clean_jerk 233|snatch 233|snatch_power 132|thruster 232|wall_ball 221|burpee 211|burpee_bar 211|box_jump 301|box_jump_seated 201|jump_rope 210
row_erg 102|bike 000|ski_erg 021|run 201|farmer 011|suitcase 011|overhead_carry 031|bag_carry 002|bag_shoulder 113|sled_push 201|sled_pull 101
muscle_up 030|muscle_up_down 030|ring_turn 030|ring_support 020
h_squat_band 201|h_bulgarian 200|h_lunge 200|h_lunge_kettle 201|h_step_chair 200|h_squat_one 300|h_pistol 300|h_calf_one 000|h_jump_squat 300|h_rdl_one 001|h_rdl_kettle 002|h_hinge_band 001|h_bridge_sofa 000|h_curl_towel 100
h_pushup_narrow 010|h_pushup_feet 020|h_pushup_deep 030|h_pushup_band 020|h_pike 020|h_pike_chair 030|h_floor_press 010|h_floor_press_kettle 010|h_press_bells 021|h_press_kettle 021|h_press_band 020|h_lateral_band 010
h_chinup 020|h_pullup_band 010|h_pullup_down 020|h_row_kettle 001|h_row_band 001|h_pulldown_band 010|h_row_dips 010|h_row_table 010|h_prone_raise 010
h_curl_band 000|h_curl_kettle 000|h_triceps_floor 000|h_triceps_band 020|h_triceps_kettle 020|h_knee_dips 011|h_climber 110|h_high_knees 100|h_burpee_soft 111|h_thruster 221|h_snatch_kettle 032`;
const LOAD = Object.fromEntries(TABLE.trim().split(/[|\n]/).map(x => { const [id, digits] = x.split(' '); return [id, Object.fromEntries(PLACES.map((zone, i) => [zone, +digits[i]]))]; }));
const NOTICED = 2; // с этой нагрузки предлагаем замену

export const loadOf = (id, zone) => LOAD[id]?.[zone] ?? 0;
export const rated = id => id in LOAD;
/** Какие из отмеченных мест это упражнение заметно нагружает. */
export const strained = (id, zones) => zones.filter(zone => loadOf(id, zone) >= NOTICED);

// На что менять: [почему легче, {замена: чем она мягче}, {упражнения: замены по порядку}].
// Замена всегда нагружает место меньше и работает на те же мышцы: это проверяет tests/joints.test.js.
const GENTLE = {
  knee: [{
    squat_box: 'Таз уходит назад, голень почти не наклоняется, а глубину задаёт ящик.',
    leg_press: 'Глубину легко ограничить: сгибай колени только до прямого угла.',
    hack: 'Глубину легко ограничить: сгибай колени только до прямого угла.',
    step_up: 'Возьми ступень не выше 20 см: на ней колену легче, чем в выпаде.',
    squat_air: 'Только вес тела. Приседай до той глубины, где не тянет.',
    leg_ext: 'Разгибай ногу из согнутой только до половины: в этой части колену легче.',
    lunge_back: 'Шаг назад мягче, чем вперёд: колено не гасит удар.',
    h_step_chair: 'Возьми невысокую ступень и не отталкивайся нижней ногой.',
    bridge_one: 'Ягодицы и бедро работают, а колено почти нет.',
    clean_power: 'Штангу ловишь почти стоя, без глубокого приседа.',
    snatch_power: 'Штангу ловишь почти стоя, без глубокого приседа.',
    push_press: 'Колени только чуть подседают, глубокого приседа нет.',
    h_press_bells: 'Тот же жим, но без приседа.',
    h_press_kettle: 'Тот же жим, но без приседа.',
    h_burpee_soft: 'Без прыжка и жёсткого приземления.',
    bike: 'Дыхание работает так же, а ударов по колену нет.',
    row_erg: 'Ударов нет, но не складывайся глубоко вперёд.',
    swing: 'Взрывная работа ног без прыжка и глубокого приседа.',
  }, {
    squat: 'squat_box leg_press', squat_high: 'squat_box leg_press', squat_pause: 'squat_box leg_press', squat_tempo: 'squat_box leg_press', squat_speed: 'swing',
    squat_front: 'step_up', hack: 'leg_press leg_ext', sissy: 'leg_ext', bulgarian: 'step_up squat_air', bulgarian_smith: 'step_up', lunge_back: 'step_up squat_air', lunge_walk: 'step_up lunge_back', lunge_bag: 'step_up lunge_back',
    clean: 'clean_power', clean_hang: 'clean_power', clean_jerk: 'clean_power', snatch: 'snatch_power', thruster: 'push_press', wall_ball: 'push_press squat_air',
    burpee: 'h_burpee_soft', burpee_bar: 'h_burpee_soft', box_jump: 'step_up', box_jump_seated: 'swing', jump_rope: 'bike row_erg', run: 'bike row_erg', sled_push: 'bike',
    h_squat_band: 'squat_air bridge_one', h_bulgarian: 'squat_air bridge_one', h_lunge: 'squat_air bridge_one', h_lunge_kettle: 'squat_air bridge_one', h_step_chair: 'squat_air bridge_one',
    h_squat_one: 'h_step_chair squat_air', h_pistol: 'h_step_chair squat_air', h_jump_squat: 'squat_air', h_thruster: 'h_press_bells h_press_kettle',
  }],
  shoulder: [{
    bench_medium: 'Хват уже обычного: плечу спокойнее, а движение почти то же.',
    bench_floor: 'Пол останавливает локти, и плечо не растягивается внизу.',
    bench_close: 'Локти ближе к телу, плечо внизу не растягивается.',
    bells_flat: 'Ладони можно развернуть друг к другу и держать локти ближе к телу.',
    bells_incline: 'Наклон небольшой, ладони друг к другу, руки не уходят за голову.',
    press_machine: 'Путь задан тренажёром, плечу не нужно удерживать вес.',
    press_seated: 'Ладони друг к другу, локти чуть впереди. Опускай до уровня ушей.',
    crossover: 'Руки не отводи дальше плеч, тогда сустав не растягивается.',
    pushup: 'Локти под углом к телу, лопатки свободно двигаются.',
    pushup_bench: 'Вес меньше, чем от пола: плечу легче.',
    lateral_cable: 'Поднимай до уровня плеча и чуть вперёд, не выше.',
    shrug_bells: 'Трапеция работает, а плечо не поднимается.',
    pulldown_neutral: 'Ладони друг к другу, вес подбираешь сам, нет рывка в нижней точке.',
    pullup_assist: 'Гравитрон снимает часть веса, внизу не повисай расслабленно.',
    ring_row: 'Тянешь перед собой, а не над головой. Кисти свободно поворачиваются.',
    h_pullup_band: 'Резинка снимает часть веса, внизу не повисай расслабленно.',
    h_pulldown_band: 'Тянешь сидя, вес тела на плече не висит.',
    h_row_band: 'Тянешь к поясу, рука не поднимается над головой.',
    row_bell: 'Тянешь к поясу, рука не поднимается над головой.',
    h_row_kettle: 'Тянешь к поясу, рука не поднимается над головой.',
    h_row_dips: 'Тянешь перед собой, а не над головой.',
    h_row_table: 'Тянешь перед собой, а не над головой.',
    curl_cable: 'Локоть у тела, плечо не растягивается назад.',
    preacher: 'Руки лежат на опоре, плечо почти не работает.',
    curl_bells: 'Локоть у тела, плечо не растягивается назад.',
    pushdown: 'Локти у тела, руки не поднимаются над головой.',
    h_triceps_floor: 'Локти впереди, а не над головой.',
    h_pushup_narrow: 'Локти вдоль тела, руки не поднимаются над головой.',
    h_floor_press: 'Пол останавливает локти, и плечо не растягивается внизу.',
    h_floor_press_kettle: 'Пол останавливает локоть, и плечо не растягивается внизу.',
    h_lateral_band: 'Поднимай до уровня плеча и чуть вперёд, не выше.',
    clean_power: 'Взрывная работа та же, но без штанги над головой.',
    deadlift_snatch: 'Тяга та же, но без штанги над головой.',
    squat_goblet: 'Ноги работают так же, а руки не поднимаются над головой.',
    squat_air: 'Ноги работают так же, а руки не поднимаются над головой.',
    farmer: 'Руки внизу, плечо держит вес в спокойном положении.',
    swing: 'Гиря не поднимается выше груди.',
    bike: 'Дыхание работает так же, а руки отдыхают.',
    row_erg: 'Тянешь к животу, руки не поднимаются над головой.',
    dead_bug: 'Пресс работает лёжа, руками висеть не нужно.',
    hollow: 'Пресс работает лёжа, руками висеть не нужно.',
  }, {
    bench: 'bench_medium bench_floor bells_flat press_machine', bench_pause: 'bench_medium bench_floor bells_flat press_machine', bench_tempo: 'bench_medium bench_floor bells_flat press_machine',
    bench_speed: 'bench_medium bench_floor bells_flat press_machine', bench_stop: 'bench_medium bench_floor bells_flat press_machine', bench_incline: 'bells_incline press_machine',
    fly_machine: 'crossover press_machine', fly_incline: 'crossover press_machine', dips: 'bench_close press_machine pushup', ohp: 'press_seated bells_incline lateral_cable', push_press: 'press_seated bells_incline',
    jerk: 'press_seated bells_incline', press_seated: 'bells_incline lateral_cable', press_smith: 'bells_incline lateral_cable', lateral: 'lateral_cable', upright_row: 'lateral_cable shrug_bells', front_raise: 'bells_incline',
    handstand: 'press_seated pushup', handstand_walk: 'pushup', pullup: 'pulldown_neutral pullup_assist ring_row h_pullup_band h_pulldown_band h_row_band row_bell', pullup_chest: 'pulldown_neutral pullup_assist ring_row', hang: 'farmer',
    pullover: 'pulldown_neutral', curl_incline: 'curl_cable curl_bells preacher', triceps_over: 'pushdown', toes_bar: 'dead_bug hollow', clean_jerk: 'clean_power', snatch: 'clean_power deadlift_snatch', snatch_power: 'clean_power deadlift_snatch',
    thruster: 'squat_goblet', wall_ball: 'squat_goblet squat_air', overhead_carry: 'farmer', ski_erg: 'bike row_erg', muscle_up: 'ring_row pulldown_neutral', muscle_up_down: 'ring_row pulldown_neutral', ring_turn: 'pushup', ring_support: 'pushup',
    h_pushup_feet: 'pushup pushup_bench', h_pushup_deep: 'pushup pushup_bench', h_pushup_band: 'pushup pushup_bench', h_pike: 'h_pushup_narrow h_floor_press pushup_bench', h_pike_chair: 'h_pushup_narrow h_floor_press pushup_bench',
    h_press_bells: 'h_floor_press h_lateral_band pushup', h_press_kettle: 'h_floor_press_kettle h_lateral_band pushup', h_press_band: 'h_lateral_band pushup',
    h_chinup: 'h_pullup_band h_pulldown_band h_row_band row_bell h_row_kettle h_row_dips h_row_table', h_pullup_down: 'pullup_assist pulldown_neutral h_pullup_band h_pulldown_band h_row_band row_bell h_row_kettle h_row_dips h_row_table',
    h_triceps_band: 'h_triceps_floor h_pushup_narrow', h_triceps_kettle: 'h_triceps_floor h_pushup_narrow', h_thruster: 'squat_goblet', h_snatch_kettle: 'swing',
  }],
  back: [{
    squat_box: 'Из трёх видов приседа у него самая маленькая нагрузка на поясницу.',
    leg_press: 'Штанга не давит на спину. Таз от сиденья не отрывай.',
    hack: 'Спина лежит на опоре, наклона нет.',
    bulgarian: 'Корпус прямее, а вес вдвое меньше, чем в приседе.',
    step_up: 'Корпус прямой, вес небольшой.',
    squat_goblet: 'Вес спереди помогает держать спину прямо.',
    squat_air: 'Только вес тела, спину ничего не нагружает.',
    deadlift_blocks: 'Штанга стоит выше, наклон меньше. Вес при этом не прибавляй.',
    rdl_bells: 'Вес меньше, гантели держишь у самых ног.',
    hip_thrust: 'Таз работает в полную силу, а спина лежит на опоре.',
    leg_curl_lying: 'Задняя часть бедра работает лёжа, без наклона.',
    leg_curl_seated: 'Задняя часть бедра работает сидя, без наклона.',
    h_rdl_one: 'На одной ноге хватает половины веса.',
    h_hinge_band: 'Внизу, где пояснице труднее всего, резинка почти не тянет.',
    hyper_reverse: 'Корпус лежит на опоре, двигаются только ноги.',
    bridge: 'Спина лежит на полу, веса нет.',
    bridge_one: 'Спина лежит на полу, веса нет.',
    h_bridge_sofa: 'Спина лежит на полу, веса нет.',
    h_curl_towel: 'Задняя часть бедра работает лёжа, без наклона.',
    row_chest: 'Грудь лежит на опоре, и пояснице не нужно держать наклон.',
    row_machine: 'Грудь упирается в подушку, и пояснице не нужно держать наклон.',
    row_cable: 'Сидишь прямо, наклон держать не нужно.',
    press_seated: 'Спина опирается на спинку, не прогибайся.',
    press_smith: 'Спина опирается на спинку, путь задан тренажёром.',
    dead_bug: 'Поясница прижата к полу всё упражнение.',
    knee_raise: 'Согнутые ноги легче, пояснице не приходится прогибаться.',
    plank: 'Спина не сгибается, держишь ровно.',
    box_jump: 'Взрывная работа ног без наклона с весом. Спускайся шагом.',
    wall_ball: 'Корпус прямой, вес лёгкий.',
    bike: 'Дыхание работает так же, наклона с усилием нет.',
  }, {
    squat: 'squat_box leg_press hack bulgarian', squat_high: 'leg_press hack bulgarian', squat_pause: 'squat_box leg_press bulgarian', squat_tempo: 'leg_press hack bulgarian', squat_speed: 'box_jump leg_press', squat_box: 'leg_press squat_goblet',
    squat_front: 'leg_press squat_goblet bulgarian', squat_bag: 'squat_goblet', lunge_bag: 'step_up squat_goblet', deadlift: 'deadlift_blocks hip_thrust', deadlift_pause: 'deadlift_blocks hip_thrust', deadlift_knee: 'deadlift_blocks hip_thrust', deadlift_deficit: 'deadlift_blocks hip_thrust',
    deadlift_snatch: 'hip_thrust', deadlift_speed: 'hip_thrust', deadlift_blocks: 'hip_thrust', rdl: 'rdl_bells leg_curl_lying leg_curl_seated hip_thrust', stiff: 'rdl_bells leg_curl_lying leg_curl_seated hip_thrust', good_morning: 'rdl_bells leg_curl_lying leg_curl_seated hip_thrust',
    rdl_bells: 'leg_curl_lying leg_curl_seated hip_thrust h_rdl_one bridge_one', hyper: 'hyper_reverse bridge', swing: 'hip_thrust h_hinge_band bridge_one bridge', row_bar: 'row_chest row_machine row_cable', row_tbar: 'row_chest row_machine row_cable',
    ohp: 'press_seated press_smith', push_press: 'press_seated press_smith', jerk: 'press_seated press_smith', situp: 'dead_bug plank', leg_raise: 'knee_raise dead_bug plank', toes_bar: 'knee_raise dead_bug',
    clean: 'box_jump step_up', clean_power: 'box_jump step_up', clean_hang: 'box_jump step_up', clean_jerk: 'press_seated box_jump', snatch: 'box_jump step_up', snatch_power: 'box_jump step_up', thruster: 'wall_ball squat_goblet',
    row_erg: 'bike', bag_shoulder: 'hip_thrust', h_rdl_kettle: 'h_hinge_band h_curl_towel bridge_one', h_snatch_kettle: 'bridge_one',
  }],
};
const LISTS = Object.fromEntries(PLACES.map(zone => [zone, Object.fromEntries(Object.entries(GENTLE[zone][1]).map(([id, text]) => [id, text.split(' ')]))]));
export const gentleList = (zone, id) => LISTS[zone][id] ?? [];
export const reasonFor = (zone, id) => GENTLE[zone][0][id];

/** Варианты того же движения. Силовым программам они нужны первыми: так не теряется навык. Остальным первыми идут тренажёры и гантели. */
const SAME_LIFT = new Set(['squat_box', 'bench_medium', 'bench_floor', 'deadlift_blocks', 'clean_power', 'snatch_power']);
/** Новичку не предлагаем то, где сначала нужен навык. */
const SKILLED = new Set(['bulgarian', 'deadlift_blocks', 'bench_floor', 'box_jump', 'swing', 'h_rdl_one']);

export const SHARE = 0.8; // насколько легче то же упражнение
const MILDER = {
  knee: 'Вес меньше, приседай неглубоко: до той точки, где ещё не тянет.',
  shoulder: 'Вес меньше, веди медленно и не растягивай плечо в крайней точке.',
  back: 'Вес меньше, спина ровная, каждый повтор медленно и без рывка.',
};
const MILDER_OWN = {
  leg_ext: 'Вес меньше, разгибай ногу из согнутой только до половины: в этой части колену легче.',
  leg_press: 'Вес меньше, сгибай колени только до прямого угла.', hack: 'Вес меньше, сгибай колени только до прямого угла.',
  lateral: 'Вес меньше, поднимай до уровня плеча и чуть вперёд, не выше.',
};
/** Замена мягче: отмеченные места нагружает меньше и ни одному из них не делает хуже. */
export const gentle = (id, other, zones) => other !== id && strained(id, zones).every(zone => loadOf(other, zone) < loadOf(id, zone)) && zones.every(zone => loadOf(other, zone) <= Math.max(1, loadOf(id, zone)));

/** То же упражнение полегче. */
export const milder = (id, zones) => {
  const [zone] = strained(id, zones);
  return (zone !== 'back' && MILDER_OWN[id]) || MILDER[zone ?? zones[0]];
};

/**
 * Чем заменить упражнение, пока что-то беспокоит: [{id, why, share?}], лучшее первым.
 * strength: силовая программа, lock: упражнение держит всю программу и обычной замене не подлежит, loaded: есть вес, который можно убавить,
 * taken: что уже стоит в этот день, fits: есть ли у человека снаряд.
 */
export function gentler(id, zones, { strength = false, lock = false, loaded = true, beginner = false, taken = new Set(), fits = () => true } = {}) {
  const hit = strained(id, zones);
  if (!hit.length) return [];
  const suits = x => !taken.has(x) && !(beginner && SKILLED.has(x)) && gentle(id, x, zones) && fits(x);
  const found = [...new Set(hit.flatMap(zone => gentleList(zone, id)))].filter(suits)
    .map(x => ({ id: x, why: reasonFor(hit.find(zone => gentleList(zone, id).includes(x)), x) }));
  const near = found.filter(x => SAME_LIFT.has(x.id)), far = found.filter(x => !SAME_LIFT.has(x.id));
  const list = strength || lock ? [...near, ...far] : [...far, ...near], same = loaded ? [{ id, share: SHARE, why: milder(id, zones) }] : [];
  return lock ? [...same, ...list] : [...list, ...same]; // главное движение сначала просто облегчаем
}

// Комплексы кроссфита: {место: {упражнение: [движение и замена из CIRCUIT в js/swap.js, чем стало, почему легче]}}. Объём работы пересчитывает js/swap.js.
export const CIRCUIT_CARE = {
  knee: {
    run: ['run', 'bike', 'bike', 'По времени столько же, а ударов по колену нет.'], box_jump: ['box', 'step', 'step_up', 'Без прыжка и приземления. Ступень бери пониже.'],
    burpee: ['burpee', 'soft', 'h_burpee_soft', 'Без прыжка и жёсткого приземления.'],
  },
  shoulder: {
    pullup: ['pullup', 'ring', 'ring_row', 'Тянешь перед собой, а не над головой.'], pullup_chest: ['pullup', 'ring', 'ring_row', 'Тянешь перед собой, а не над головой.'],
    handstand: ['handstand', 'bells', 'press_seated', 'Вес гантелей подбираешь сам, возьми лёгкие.'], toes_bar: ['toes', 'crunch', 'crunch', 'Пресс работает лёжа, руками висеть не нужно.'],
  },
  back: {
    row_erg: ['row', 'bike', 'bike', 'По времени столько же, а наклона с усилием нет.'], toes_bar: ['toes', 'knees', 'knee_raise', 'Согнутые ноги легче, пояснице не приходится прогибаться.'],
    deadlift: ['pull', 'bells', 'rdl_bells', 'Гантели держишь у самых ног. Возьми лёгкие.'],
  },
};
