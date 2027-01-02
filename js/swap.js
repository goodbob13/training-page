// Замена упражнения: чем можно заменить, на какой срок и как пересчитать нагрузку. Ничего не знает ни об экране, ни о дневнике.
// Список замен составлен вручную, движение к движению. Правила ниже убирают из него то, что портит конкретную программу.
import { repRange, reserveAt } from './domain.js';
import { homeItem, homePeers } from './home.js';

// ---------- Упражнения ----------
// Названия: как в бодибилдинге и «Только верх», а после | варианты других направлений: «pl:…».
// Навык: 1 тренажёр или простое движение, 2 гантели и свой вес, 3 тяжёлая штанга, 4 только для опытных.
// Поясница: 0 отдыхает … 3 под полной нагрузкой. До отказа: 0 опасно без страховки … 2 безопасно.
// Повторы: от скольких до скольких упражнение имеет смысл. О нём: чем оно отличается, одной фразой.
const TABLE = {
  legs: { // присед и его ближайшие замены
    squat: ['Присед со штангой|pl:Присед|cf:Приседания со штангой', 3, 3, 0, 1, 20, 'Основной присед'],
    squat_high: ['Присед с высоким грифом', 3, 3, 0, 1, 12, 'Та же рама, но корпус ровнее'],
    squat_front: ['Присед со штангой на груди|pl:Фронтальный присед|cf:Фронтальный присед', 3, 2, 0, 1, 12, 'Корпус ровнее, поясница нагружена меньше'],
    squat_pause: ['Присед с паузой 2 с|cf:Присед с паузой', 3, 3, 0, 1, 12, 'Тоже учит вставать из нижней точки'],
    squat_tempo: ['Темповый присед 3-1-0', 3, 3, 0, 1, 12, 'Тоже про контроль внизу, но за счёт медленного опускания'],
    squat_speed: ['Присед на скорость', 3, 3, 0, 1, 5, 'Тот же вес, но вверх как можно быстрее'],
    squat_box: ['Присед на ящик', 3, 3, 0, 1, 8, 'Присед с остановкой на ящике'],
    squat_goblet: ['Гоблет-присед с гантелью|cf:Гоблет-присед', 1, 1, 1, 8, 20, 'Самый простой присед с весом: гантель у груди'],
    hack: ['Гакк-присед', 1, 1, 2, 5, 25, 'Тот же присед, но спину держит тренажёр'],
    leg_press: ['Жим ногами', 1, 0, 2, 5, 30, 'Бёдра и ягодицы работают, поясница отдыхает'],
    bulgarian: ['Болгарские выпады с гантелями|pl:Болгарские выпады|cf:Болгарские выпады', 2, 1, 1, 6, 20, 'Каждая нога отдельно, хватит гантелей и скамьи', 'ногу'],
    bulgarian_smith: ['Болгарские выпады в Смите', 2, 1, 1, 6, 20, 'Каждая нога отдельно, равновесие держит тренажёр', 'ногу'],
    lunge_back: ['Выпады назад с гантелями|cf:Обратные выпады с гантелями', 2, 1, 1, 6, 20, 'Каждая нога отдельно, хватит одних гантелей', 'ногу'],
    step_up: ['Зашагивания на платформу|cf:Зашагивания на тумбу с гантелями', 1, 1, 1, 8, 20, 'Каждая нога отдельно, нужна скамья или тумба', 'ногу'],
  },
  quads: {
    leg_ext: ['Разгибание ног в тренажёре', 1, 0, 2, 6, 40, 'Только передняя часть бедра'],
    sissy: ['Сисси-присед с опорой', 2, 0, 1, 6, 20, 'Тоже передняя часть бедра, тренажёр не нужен'],
  },
  hams: {
    leg_curl_lying: ['Сгибание ног лёжа|pl:Сгибания ног лёжа|cf:Сгибания ног', 1, 0, 2, 5, 40, 'То же сгибание, только лёжа'],
    leg_curl_seated: ['Сгибание ног сидя', 1, 0, 2, 5, 40, 'То же сгибание, но сидя мышца растянута сильнее'],
    leg_curl_standing: ['Сгибание ног стоя по одной', 1, 0, 2, 6, 40, 'То же сгибание, каждая нога отдельно', 'ногу'],
    h_curl_towel: ['Сгибание ног с полотенцем', 1, 0, 1, 6, 20, 'Тренажёр не нужен: лёжа на спине, пятки скользят по полу', '', 'свой вес'],
  },
  calves: {
    calf: ['Подъём на носки стоя|cf:Подъёмы на носки', 1, 1, 2, 6, 40, 'Те же икры, колени прямые'],
    calf_press: ['Подъём на носки в жиме ногами', 1, 0, 2, 6, 40, 'Те же икры, колени почти прямые'],
    h_calf_one: ['Подъём на носки на одной ноге', 1, 0, 2, 8, 25, 'Тренажёр не нужен: одна нога на ступени, в руке гантель', 'ногу'],
    calf_seated: ['Подъём на носки сидя', 1, 0, 2, 6, 40, 'Икры сидя, работает мышца под икроножной'],
  },
  hinge: { // наклоны и тяги с пола
    deadlift: ['Становая тяга', 3, 3, 0, 1, 10, 'Основная тяга с пола'],
    deadlift_pause: ['Тяга с паузой под коленом', 3, 3, 0, 1, 8, 'Тоже учит держать спину у пола и вести гриф близко'],
    deadlift_knee: ['Тяга до колена', 3, 3, 0, 1, 8, 'Отдельно первая половина тяги, от пола до колена'],
    deadlift_deficit: ['Тяга из ямы 3–5 см', 3, 3, 0, 1, 8, 'Труднее начало движения'],
    deadlift_speed: ['Тяга на скорость', 3, 3, 0, 1, 5, 'Тот же вес, но вверх как можно быстрее'],
    deadlift_blocks: ['Тяга с плинтов от колена|cf:Тяга с плинтов', 3, 3, 0, 1, 8, 'Отдельно верхняя половина тяги'],
    stiff: ['Тяга на прямых ногах из ямы', 3, 3, 0, 4, 10, 'Наклон с глубоким растяжением задней части бедра'],
    rdl: ['Румынская тяга', 2, 2, 0, 5, 15, 'То же движение тазом со штангой, без отрыва с пола'],
    rdl_bells: ['Румынская тяга с гантелями', 2, 2, 1, 6, 15, 'То же движение тазом, хватит гантелей'],
    h_rdl_one: ['Румынская тяга на одной ноге с гантелью', 2, 1, 1, 6, 15, 'То же движение на одной ноге: вес меньше, пояснице легче', 'ногу'],
    good_morning: ['Доброе утро', 4, 3, 0, 5, 12, 'Наклон со штангой на спине'],
    hyper: ['Гиперэкстензия|cf:Обратная гиперэкстензия или гиперэкстензия', 1, 1, 2, 6, 25, 'То же движение тазом на скамье, пояснице легче'],
    hyper_reverse: ['Обратная гиперэкстензия', 1, 1, 2, 6, 25, 'То же разгибание таза, но двигаются ноги, а не корпус'],
  },
  glutes: {
    hip_thrust: ['Ягодичный мост со штангой от скамьи|cf:Ягодичный мост', 1, 0, 1, 5, 20, 'Ягодицы под большим весом, спина не нагружена'],
    h_bridge_sofa: ['Ягодичный мост на одной ноге с дивана', 1, 0, 1, 8, 20, 'Тот же мост без штанги: плечи на скамье, работает одна нога', 'ногу'],
    bridge: ['Ягодичный мост на полу', 1, 0, 2, 8, 30, 'Тот же мост на полу, снаряды не нужны'],
    bridge_one: ['Ягодичный мост на одной ноге', 1, 0, 2, 8, 25, 'Тот же мост на полу, но труднее: работает одна нога', 'ногу'],
    hyper_glutes: ['Гиперэкстензия с акцентом на ягодицы', 1, 1, 2, 6, 30, 'Ягодицы на скамье для гиперэкстензии'],
    kickback: ['Отведение ноги назад на блоке', 1, 0, 2, 8, 30, 'Только ягодицы, с лёгким весом', 'ногу'],
    abduction: ['Отведение бедра в тренажёре', 1, 0, 2, 8, 40, 'Ягодицы сбоку'],
  },
  chest: { // жимы лёжа
    bench: ['Жим лёжа', 3, 0, 0, 1, 15, 'Тот же жим со штангой'],
    bench_medium: ['Жим лёжа средним хватом', 3, 0, 0, 1, 15, 'Тот же жим, хват чуть уже'],
    bench_pause: ['Жим лёжа с паузой 2 с', 3, 0, 0, 1, 12, 'Тоже учит жать с груди без отбива'],
    bench_tempo: ['Темповый жим 3-1-0', 3, 0, 0, 1, 12, 'Тоже про контроль у груди, но за счёт медленного опускания'],
    bench_stop: ['Жим с остановкой над грудью', 3, 0, 0, 1, 8, 'Тоже про самую трудную точку, но без опоры на грудь'],
    bench_speed: ['Жим лёжа на скорость', 3, 0, 0, 1, 6, 'Тот же вес, но вверх как можно быстрее'],
    bench_board: ['Дожим с бруска 5–7 см', 3, 0, 0, 1, 10, 'Тоже верхняя половина жима: больше работает трицепс'],
    bench_pins: ['Жим с упоров в раме', 3, 0, 0, 1, 10, 'Тоже верхняя половина жима, начинаешь с упоров'],
    bench_floor: ['Жим с пола', 2, 0, 0, 1, 12, 'Тоже без нижней части: больше работает трицепс'],
    bench_close: ['Жим лёжа узким хватом|cf:Жим узким хватом', 3, 0, 0, 1, 15, 'Тоже больше нагружает трицепс, чем грудь'],
    bells_flat: ['Жим гантелей лёжа', 2, 0, 1, 5, 20, 'Тот же жим гантелями, страховка не нужна. Две гантели вместе обычно легче штанги примерно на 17%'],
    press_machine: ['Жим от груди в тренажёре', 1, 0, 2, 4, 30, 'Тот же жим, вес ведёт тренажёр'],
    dips: ['Отжимания на брусьях', 2, 0, 1, 5, 20, 'Грудь и трицепс с весом тела, легко: вес на пояс'],
    pushup: ['Отжимания от пола', 1, 0, 2, 8, 30, 'Тот же жим без снарядов', '', 'свой вес'],
    h_pushup_narrow: ['Узкие отжимания', 1, 0, 2, 8, 30, 'Трицепс и грудь без снарядов', '', 'свой вес'],
  },
  incline: {
    bench_incline: ['Жим штанги на наклонной 30°|pl:Наклонный жим штанги', 3, 0, 0, 3, 15, 'Тот же наклонный жим со штангой'],
    bells_incline: ['Жим гантелей на наклонной 30°|pl:Жим гантелей на наклонной|cf:Жим гантелей на наклонной скамье', 2, 0, 1, 5, 20, 'Тот же наклонный жим гантелями'],
  },
  fly: {
    fly_machine: ['Сведение в тренажёре «бабочка»', 1, 0, 2, 6, 40, 'То же сведение рук в тренажёре'],
    crossover: ['Сведение рук в кроссовере', 1, 0, 2, 6, 40, 'То же сведение рук на блоках'],
    fly_incline: ['Разведение гантелей на наклонной', 2, 0, 0, 8, 20, 'То же сведение рук, хватит гантелей'],
  },
  press: { // жимы вверх
    ohp: ['Жим штанги стоя|pl:Жим стоя|cf:Жим стоя', 3, 2, 0, 1, 12, 'Тот же жим вверх, стоя со штангой'],
    push_press: ['Жимовой швунг', 3, 2, 0, 1, 8, 'Тот же жим вверх с помощью ног'],
    press_seated: ['Жим гантелей сидя', 2, 1, 1, 5, 20, 'Тот же жим вверх гантелями, спину держит спинка'],
    press_smith: ['Жим вверх в тренажёре или Смите', 1, 0, 2, 4, 25, 'Тот же жим вверх, вес ведёт тренажёр'],
    h_press_bells: ['Жим гантелей стоя', 2, 1, 1, 6, 15, 'Тот же жим вверх гантелями стоя'],
    handstand: ['Отжимания в стойке на руках', 4, 0, 0, 2, 15, 'Жим веса тела вверх', '', 'свой вес'],
    h_pike: ['Отжимания уголком', 2, 0, 1, 4, 20, 'Тот же жим веса тела вверх, но ноги на полу', '', 'свой вес'],
  },
  side: {
    lateral: ['Разведение гантелей в стороны|pl:Разведение в стороны|cf:Разведения в стороны', 1, 0, 2, 8, 40, 'То же разведение гантелями'],
    lateral_cable: ['Разведение в сторону на нижнем блоке', 1, 0, 2, 8, 30, 'То же разведение на блоке, каждая рука отдельно', 'руку'],
    upright_row: ['Протяжка с широким хватом', 2, 0, 1, 8, 15, 'Средняя часть плеча и трапеция. Локти не выше плеч'],
  },
  rear: {
    rear_machine: ['Обратные разведения в тренажёре', 1, 0, 2, 8, 40, 'То же разведение назад в тренажёре'],
    face_pull: ['Тяга каната к лицу|cf:Подтягивание штанги к лицу или резинки', 1, 0, 2, 8, 30, 'Задняя часть плеча и верх спины на блоке'],
    wu_pull_apart: ['Разведение резинки перед собой', 1, 0, 2, 10, 30, 'Тренажёр не нужен, хватит резинки', '', 'свой вес'],
  },
  traps: {
    shrug_bells: ['Шраги с гантелями', 1, 1, 2, 6, 25, 'То же движение с гантелями'],
    shrug_bar: ['Шраги', 1, 1, 1, 6, 20, 'То же движение со штангой'],
  },
  down: { // тяги сверху
    pullup: ['Подтягивания|cf:Подтягивания строгие', 2, 0, 1, 3, 20, 'То же движение с весом тела', '', 'вес тела'],
    h_chinup: ['Подтягивания обратным хватом', 2, 0, 1, 3, 20, 'То же движение, бицепс помогает больше', '', 'вес тела'],
    pullup_assist: ['Подтягивания в гравитроне', 1, 0, 2, 4, 20, 'То же подтягивание, но тренажёр помогает'],
    h_pullup_band: ['Подтягивания с резинкой', 1, 0, 1, 4, 20, 'То же подтягивание, но помогает резинка', '', 'вес тела'],
    pullup_chest: ['Подтягивания к груди, взрывные', 3, 0, 0, 1, 8, 'Взрывная тяга, часть выхода на кольца', '', 'вес тела'],
    h_pullup_down: ['Негативные подтягивания', 2, 0, 1, 2, 8, 'Только опускание, медленно', '', 'вес тела'],
    pulldown: ['Тяга верхнего блока к груди|pl:Тяга верхнего блока|cf:Тяга верхнего блока', 1, 0, 2, 4, 30, 'То же движение на блоке'],
    pulldown_neutral: ['Тяга верхнего блока узким нейтральным хватом', 1, 0, 2, 4, 30, 'То же движение на блоке, ладони смотрят друг на друга'],
    pulldown_under: ['Тяга верхнего блока обратным хватом', 1, 0, 2, 4, 30, 'То же движение на блоке, бицепс помогает больше'],
  },
  pullover: {
    pullover: ['Пуловер на верхнем блоке', 1, 0, 2, 8, 40, 'Широчайшие без помощи бицепса'],
  },
  row: { // тяги к поясу
    row_bar: ['Тяга штанги в наклоне', 3, 2, 0, 4, 15, 'Та же тяга к поясу со штангой'],
    row_tbar: ['Тяга Т-грифа', 2, 2, 1, 5, 15, 'Та же тяга в наклоне, гриф закреплён одним концом'],
    row_bell: ['Тяга гантели одной рукой|pl:Тяга гантели в наклоне', 1, 1, 1, 6, 20, 'Та же тяга к поясу, свободная рука держит корпус', 'руку'],
    row_chest: ['Тяга с упором груди', 1, 0, 2, 5, 25, 'Та же тяга к поясу, грудь на опоре, поясница отдыхает'],
    row_cable: ['Тяга горизонтального блока', 1, 1, 2, 5, 30, 'Та же тяга к поясу сидя на блоке'],
    row_machine: ['Тяга в рычажном тренажёре одной рукой', 1, 0, 2, 5, 25, 'Та же тяга к поясу в тренажёре, каждая рука отдельно', 'руку'],
    ring_row: ['Тяга к кольцам глубоким хватом', 1, 0, 2, 4, 20, 'Тяга веса тела к кольцам или петлям', '', 'свой вес'],
  },
  biceps: {
    curl: ['Сгибание рук со штангой стоя', 1, 0, 1, 5, 20, 'То же сгибание со штангой'],
    curl_bells: ['Подъём гантелей на бицепс', 1, 0, 2, 5, 30, 'То же сгибание с гантелями'],
    curl_cable: ['Сгибание рук на нижнем блоке', 1, 0, 2, 6, 40, 'То же сгибание на блоке. Шагни вперёд, чтобы локоть ушёл назад'],
    curl_incline: ['Сгибание рук с гантелями на наклонной скамье', 1, 0, 2, 6, 20, 'То же сгибание, но внизу бицепс растянут'],
    preacher: ['Сгибание рук на скамье Скотта', 1, 0, 2, 6, 30, 'То же сгибание, локти на опоре'],
    curl_concentration: ['Концентрированные сгибания', 1, 0, 2, 6, 20, 'То же сгибание с упором локтя, по одной руке', 'руку'],
    curl_drag: ['Протяжка грифа на бицепс вдоль корпуса', 1, 0, 1, 6, 15, 'Сгибание, в котором локти уходят назад'],
  },
  forearm: {
    hammer: ['Молотковые сгибания', 1, 0, 2, 6, 30, 'Бицепс и предплечье, ладони друг к другу'],
    curl_reverse: ['Сгибание рук обратным хватом', 1, 0, 2, 8, 20, 'Бицепс и предплечье, ладони вниз. Вес примерно вдвое меньше обычного сгибания'],
  },
  triceps: {
    pushdown: ['Разгибание рук на блоке|pl:Разгибания на блоке|cf:Разгибания рук на блоке', 1, 0, 2, 6, 40, 'Трицепс на блоке, локти прижаты к корпусу'],
    triceps_over: ['Разгибание рук из-за головы на блоке', 1, 0, 2, 6, 30, 'Трицепс на блоке, руки над головой'],
    skull: ['Французский жим лёжа', 2, 0, 1, 6, 15, 'Трицепс со штангой лёжа'],
    h_triceps_floor: ['Разгибание рук с гантелями на полу', 1, 0, 2, 6, 20, 'Трицепс с гантелями лёжа, блок не нужен'],
    h_triceps_kettle: ['Разгибание рук с гирей из-за головы', 1, 0, 2, 6, 20, 'Руки тоже над головой, хватит гири или гантели'],
  },
  abs: {
    crunch_cable: ['Скручивания на верхнем блоке|pl:Скручивания на блоке', 1, 0, 2, 6, 40, 'То же скручивание с весом на блоке'],
    crunch: ['Скручивания', 1, 0, 2, 8, 40, 'То же скручивание на полу', '', 'свой вес'],
    situp: ['Подъём корпуса на наклонной скамье', 1, 0, 2, 8, 30, 'Пресс на наклонной скамье', '', 'свой вес'],
    knee_raise: ['Подъём коленей в висе', 1, 0, 2, 6, 30, 'Пресс в висе, колени согнуты: легче, чем с прямыми ногами', '', 'свой вес'],
    leg_raise: ['Подъём ног в висе|cf:Подъём прямых ног в висе', 2, 0, 2, 5, 30, 'Пресс в висе с прямыми ногами', '', 'свой вес'],
    h_knee_dips: ['Подъём коленей в упоре на брусьях', 1, 0, 2, 6, 30, 'То же движение, но хват не устаёт', '', 'свой вес'],
  },
  hold: { // корпус на время
    plank: ['Планка', 1, 0, 2, 10, 90, 'Корпус ровный, держишь время', '', 'свой вес'],
    plank_side: ['Боковая планка', 1, 0, 2, 10, 60, 'То же удержание, но на боку', 'сторону', 'свой вес'],
    hollow: ['Полая лодочка', 2, 0, 2, 10, 60, 'То же удержание лёжа на спине', '', 'свой вес'],
  },
  rest: { // у этих своя роль в программе, замены нет или она одна
    dead_bug: ['Мёртвый жук', 1, 0, 2, 4, 20, 'Корпус лёжа на спине', 'сторону', 'свой вес'],
    plank_taps: ['Планка с касанием плеч', 1, 0, 2, 6, 40, 'Корпус не поворачивается', '', 'свой вес'],
    farmer: ['Прогулка фермера|pl:Ходьба с гантелями', 1, 1, 2, 10, 60, 'Хват и корпус'],
    suitcase: ['Прогулка с гирей в одной руке', 1, 1, 2, 10, 60, 'Хват и бок, гиря только в одной руке', 'сторону'],
    box_jump_seated: ['Прыжок на ящик из седа', 2, 0, 0, 1, 5, 'Взрывная сила ног', '', 'свой вес'],
    box_jump: ['Запрыгивания на тумбу', 1, 0, 0, 1, 20, 'Тот же прыжок, но стоя', '', 'свой вес'],
    bench_hold: ['Статическое удержание штанги', 3, 0, 0, 5, 15, 'Привыкание к большому весу'],
    hang: ['Вис глубоким хватом', 1, 0, 2, 5, 60, 'Хват для выхода на кольцах', '', 'свой вес'],
    ring_support: ['Упор на кольцах', 2, 0, 1, 5, 40, 'Устойчивость на кольцах', '', 'свой вес'],
    ring_turn: ['Переход у низких колец, ноги на полу', 2, 0, 1, 1, 10, 'Самая трудная часть выхода, но ноги помогают', '', 'свой вес'],
    muscle_up: ['Навык: выходы на кольцах, канат или ходьба на руках', 4, 0, 0, 1, 10, 'Навык', '', 'свой вес'],
    muscle_up_down: ['Медленное опускание с колец', 3, 0, 0, 1, 6, 'Выход в обратную сторону', '', 'свой вес'],
    bag_shoulder: ['Подъём мешка на плечо', 2, 2, 1, 2, 12, 'Подъём неудобного веса', 'сторону'],
    squat_bag: ['Присед с мешком в обнимку', 2, 2, 1, 4, 15, 'Присед с неудобным весом'],
  },
  lift: { // тяжёлая атлетика
    clean: ['Взятие на грудь', 4, 2, 0, 1, 5, 'Полное взятие'],
    clean_power: ['Взятие в стойку', 4, 2, 0, 1, 6, 'То же взятие без глубокого приседа, вес меньше'],
    clean_hang: ['Взятие с виса', 4, 2, 0, 1, 6, 'То же взятие, но с колен, а не с пола'],
    clean_jerk: ['Взятие и толчок', 4, 2, 0, 1, 3, 'Взятие и толчок вместе'],
    jerk: ['Толчок со стоек', 4, 2, 0, 1, 5, 'Толчок со стоек'],
    snatch: ['Рывок', 4, 2, 0, 1, 5, 'Полный рывок'],
    snatch_power: ['Рывок в стойку', 4, 2, 0, 1, 6, 'Тот же рывок без глубокого приседа, вес меньше'],
    deadlift_snatch: ['Становая тяга рывковым хватом, пауза у колена', 3, 3, 0, 1, 6, 'Тяга для рывка'],
  },
};
/** Другие записи тех же упражнений в программах. */
const ALIASES = {
  squat: ['Приседания, темп 30X1', 'Приседания, старт каждые 90 с', 'Приседания со штангой, темп 30X1'], squat_pause: ['Приседания с паузой 2 с'], squat_speed: ['Присед скоростной, старт каждые 60 с'],
  lunge_back: ['Обратные выпады'], rdl_bells: ['Румынская тяга с гантелями, темп 30X1'],
  bench: ['Жим лёжа, темп 30X1', 'Жим лёжа, старт каждые 90 с'], bench_speed: ['Жим лёжа скоростной, старт каждые 60 с'], dips: ['Глубокие отжимания на брусьях', 'Отжимания на брусьях с весом'],
  ohp: ['Жим стоя, темп 20X1', 'Жим стоя, старт каждые 90 с'], h_pullup_band: ['Подтягивания строгие (с резинкой)'], pullup: ['Подтягивания строгие или тяга блока', 'Подтягивания с весом'],
  row_bell: ['Тяга гантели с упором в скамью'], plank: ['Планка с весом'], ring_turn: ['Переход с резинкой или с тумбы'],
  clean: ['Взятие'], clean_power: ['Взятие в стойку, старт каждые 60 с'], snatch_power: ['Рывок в стойку с виса'],
};

/** Названия карточек «Базы», если они отличаются от записи в программах. */
const CARDS = {
  squat_tempo: 'Темповый присед', leg_curl_standing: 'Сгибание ноги стоя', step_up: 'Зашагивания на тумбу', deadlift_pause: 'Тяга с паузой у колена', deadlift_deficit: 'Тяга из ямы',
  deadlift_snatch: 'Становая тяга рывковым хватом', hyper_glutes: 'Гиперэкстензия на ягодицы', hip_thrust: 'Ягодичный мост со штангой', bench_pause: 'Жим лёжа с паузой', bench_tempo: 'Темповый жим лёжа',
  bench_board: 'Дожим с бруска', bench_hold: 'Удержание штанги на прямых руках', bench_incline: 'Жим штанги на наклонной', fly_machine: 'Сведение рук в тренажёре «бабочка»', upright_row: 'Протяжка широким хватом',
  shrug_bar: 'Шраги со штангой', pullup_chest: 'Взрывные подтягивания к груди', pulldown_neutral: 'Тяга верхнего блока узким хватом', ring_row: 'Тяга к кольцам', curl_incline: 'Сгибание рук на наклонной скамье',
  curl_drag: 'Протяжка грифа на бицепс', muscle_up: 'Выход на кольцах', ring_turn: 'Переход на низких кольцах', wu_pull_apart: 'Разведение резинки',
};

/** {id: {id, name, names, area, skill, spine, safe, low, high, about, side, own}} */
export const MOVES = {};
const BY_NAME = new Map();
for (const [area, list] of Object.entries(TABLE)) for (const [id, [names, skill, spine, safe, low, high, about, side = '', own = '']] of Object.entries(list)) {
  const [main, ...rest] = names.split('|'), special = Object.fromEntries(rest.map(x => [x.slice(0, 2), x.slice(3)]));
  MOVES[id] = { id, name: main, names: special, area, skill, spine, safe, low, high, about, side, own };
  for (const name of [main, ...Object.values(special), ...ALIASES[id] ?? [], ...CARDS[id] ? [CARDS[id]] : []]) BY_NAME.set(name, MOVES[id]);
}
export const moveOf = name => BY_NAME.get(name) ?? null;
const nameIn = (sport, x) => x.names[sport] ?? x.name;

// ---------- Чем заменить ----------
// Порядок важен: первыми стоят самые близкие замены.
const list = text => text.trim().split(/\s+/);
const PEERS = Object.fromEntries(Object.entries({
  squat: 'hack leg_press squat_front bulgarian squat_goblet', squat_front: 'hack leg_press squat_goblet bulgarian', squat_goblet: 'leg_press hack step_up lunge_back', squat_high: 'hack leg_press', squat_box: 'hack leg_press',
  hack: 'leg_press squat_goblet bulgarian bulgarian_smith', leg_press: 'hack squat_goblet bulgarian step_up', bulgarian: 'lunge_back bulgarian_smith step_up leg_press', bulgarian_smith: 'bulgarian lunge_back leg_press',
  lunge_back: 'bulgarian step_up leg_press', step_up: 'lunge_back bulgarian leg_press', leg_ext: 'sissy leg_press hack',
  leg_curl_lying: 'leg_curl_seated leg_curl_standing h_curl_towel', leg_curl_seated: 'leg_curl_lying leg_curl_standing h_curl_towel', leg_curl_standing: 'leg_curl_lying leg_curl_seated h_curl_towel',
  calf: 'calf_press h_calf_one calf_seated', calf_press: 'calf h_calf_one calf_seated', calf_seated: 'calf_press calf',
  deadlift: 'rdl rdl_bells hyper', rdl: 'rdl_bells h_rdl_one hyper good_morning', rdl_bells: 'rdl h_rdl_one hyper', stiff: 'rdl rdl_bells good_morning', good_morning: 'rdl rdl_bells hyper', hyper: 'hyper_reverse rdl_bells h_rdl_one good_morning',
  hip_thrust: 'h_bridge_sofa bridge_one hyper_glutes', bridge: 'bridge_one h_bridge_sofa', bridge_one: 'bridge h_bridge_sofa hip_thrust', hyper_glutes: 'hip_thrust h_bridge_sofa kickback', kickback: 'hyper_glutes bridge_one', abduction: 'kickback',
  bench: 'bells_flat press_machine dips pushup', bench_incline: 'bells_incline press_machine bells_flat', bells_incline: 'bench_incline press_machine bells_flat', bells_flat: 'press_machine bench dips pushup', press_machine: 'bells_flat pushup dips',
  dips: 'press_machine bells_flat bench_close h_pushup_narrow', pushup: 'press_machine bells_flat', bench_close: 'bench_floor dips h_pushup_narrow', bench_floor: 'bench_close dips',
  fly_machine: 'crossover fly_incline', crossover: 'fly_machine fly_incline', fly_incline: 'crossover fly_machine',
  ohp: 'press_seated press_smith h_press_bells', push_press: 'press_seated press_smith h_press_bells', press_seated: 'press_smith h_press_bells ohp', press_smith: 'press_seated h_press_bells ohp', handstand: 'h_pike press_seated',
  lateral: 'lateral_cable upright_row', lateral_cable: 'lateral upright_row', upright_row: 'lateral lateral_cable', rear_machine: 'face_pull wu_pull_apart', face_pull: 'rear_machine wu_pull_apart', shrug_bells: 'shrug_bar', shrug_bar: 'shrug_bells',
  pullup: 'pulldown pulldown_neutral pullup_assist h_chinup', pullup_chest: 'pullup pulldown', h_pullup_band: 'pullup_assist pulldown pulldown_neutral', pullup_assist: 'h_pullup_band pulldown pulldown_neutral', h_pullup_down: 'pullup_assist h_pullup_band pulldown',
  pulldown: 'pulldown_neutral pullup pulldown_under pullup_assist', pulldown_neutral: 'pulldown pullup pulldown_under pullup_assist', pulldown_under: 'pulldown_neutral pulldown h_chinup', pullover: 'pulldown_neutral pulldown',
  row_bar: 'row_tbar row_chest row_bell row_cable row_machine', row_tbar: 'row_chest row_bell row_bar row_cable', row_bell: 'row_machine row_cable row_chest', row_chest: 'row_machine row_cable row_bell',
  row_cable: 'row_chest row_machine row_bell', row_machine: 'row_bell row_chest row_cable', ring_row: 'row_cable row_bell',
  curl: 'curl_bells curl_cable preacher', curl_bells: 'curl curl_cable preacher', curl_cable: 'curl_incline curl_bells curl', curl_incline: 'curl_cable curl_bells', preacher: 'curl_concentration curl_cable curl_bells', curl_concentration: 'preacher curl_cable curl_bells', curl_drag: 'curl curl_bells curl_cable',
  hammer: 'curl_reverse curl_bells', curl_reverse: 'hammer curl_bells', pushdown: 'h_triceps_floor triceps_over skull', triceps_over: 'h_triceps_kettle skull pushdown', skull: 'h_triceps_floor triceps_over pushdown',
  crunch_cable: 'crunch situp knee_raise', leg_raise: 'knee_raise h_knee_dips crunch_cable', knee_raise: 'h_knee_dips leg_raise crunch', situp: 'crunch_cable crunch', plank: 'hollow plank_side', plank_side: 'plank', hollow: 'plank',
  dead_bug: 'crunch', plank_taps: 'dead_bug', farmer: 'suitcase', suitcase: 'farmer', box_jump_seated: 'box_jump', muscle_up: 'ring_turn', muscle_up_down: 'ring_turn', squat_bag: 'squat_goblet', bag_shoulder: 'rdl_bells',
}).map(([id, text]) => [id, list(text)]));

// Варианты приседа, жима и тяги со своим смыслом: замена только внутри того же смысла. Вес остаётся процентом от максимума,
// число это поправка к нему: новый вариант может быть труднее. Отрицательное значит «только на сегодня»: вес по силам, но смысл варианта теряется.
const VARIANTS = {
  squat_pause: { squat_tempo: 0.95, squat: -1 }, squat_tempo: { squat_pause: 1, squat: -1 }, squat_high: { squat: -1 }, squat_front: { squat_high: 1 }, squat_speed: { squat_pause: -1 }, squat_box: { squat_pause: 0.95, squat: -1 },
  bench_pause: { bench_stop: 0.95, bench_tempo: 0.95, bench: -1 }, bench_tempo: { bench_pause: 1, bench: -1 }, bench_stop: { bench_pause: 1, bench: -1 }, bench_speed: { bench_pause: -1 }, bench_medium: { bench_close: 0.95, bench: 1 },
  bench_board: { bench_pins: 0.95, bench_floor: 0.9, bench_close: 0.9 }, bench_pins: { bench_board: 1, bench_floor: 0.95, bench_close: 0.9 }, bench_floor: { bench_pins: 0.95, bench_board: 1, bench_close: 0.95 }, bench_close: { bench_medium: 1, bench_floor: 0.95 },
  deadlift_pause: { deadlift_knee: 1, deadlift: -1 }, deadlift_knee: { deadlift_pause: 0.95, deadlift: -1 }, deadlift_deficit: { deadlift_pause: 0.95, deadlift: -1 }, deadlift_blocks: { deadlift_pause: -0.85, deadlift: -0.9 }, deadlift_speed: { deadlift_pause: -1 },
  clean: { clean_power: -0.85, clean_hang: -0.85 }, clean_power: { clean_hang: -0.95 }, clean_hang: { clean_power: -0.95 }, clean_jerk: { clean_power: -0.85 }, jerk: { push_press: -0.85 }, snatch: { snatch_power: -0.85 }, deadlift_snatch: { deadlift_pause: -0.7 },
};
// Сколько поднимают в движении относительно максимума, от которого в программе взят процент. Нужно, чтобы перевести процент в запас повторов
const CAPACITY = { squat: { squat_front: 0.8, squat_high: 0.95 }, bench: { bench_incline: 0.8, bench_close: 0.93, bench_pause: 0.95, bench_floor: 0.93, bench_pins: 0.95 }, deadlift: { stiff: 0.75 } };

// ---------- Смысл, который нельзя потерять ----------
// Акцент упражнения: что оно даёт сверх «той же мышцы», и в каких программах это главное
const ACCENT = {
  upper: [['bench_incline', 'bells_incline', 'fly_incline'], ['chest', 'chestarms'], 'Верх груди получит меньше: скамья уже не наклонная'],
  over: [['triceps_over', 'h_triceps_kettle'], ['arms', 'chestarms'], 'Трицепс меньше растягивается: в опыте из-за головы он рос лучше, чем в разгибаниях вниз'],
  stretch: [['curl_incline', 'curl_cable'], ['arms', 'chestarms'], 'Бицепс внизу растягивается меньше'],
  seated: [['leg_curl_seated'], ['legs'], 'Мышца растянута меньше: в опыте сгибания сидя растили её лучше'],
  long: [['rdl', 'rdl_bells', 'h_rdl_one', 'stiff', 'good_morning'], ['legs', 'glutes'], 'Задняя часть бедра растягивается меньше, вес тоже меньше'],
  straight: [['calf', 'calf_press', 'h_calf_one'], ['legs'], 'Колени согнуты, и икроножная работает меньше'],
};
const accentOf = id => Object.keys(ACCENT).find(key => ACCENT[key][0].includes(id));
// Соседние места: мышцы почти те же, но не совсем. Сегодня выручит, на весь цикл сместит нагрузку
const NEAR = { 'quads>legs': 'Ягодицы тоже устанут', 'pullover>down': 'Бицепс тоже устанет', 'incline>chest': ACCENT.upper[2], 'forearm>biceps': 'Предплечью достанется меньше', 'chest>triceps': 'Грудь почти не работает' };
// Вес здесь ограничен гантелью или своим телом: опытному этого быстро становится мало
const LIGHT = new Set(['squat_goblet', 'step_up', 'pushup', 'h_pushup_narrow', 'h_curl_towel', 'bridge', 'bridge_one', 'wu_pull_apart', 'crunch']);
// Бодибилдинг, где сила в самих движениях со штангой это часть цели
const STRENGTH = new Set(['bb_adv_power', 'bb_int_fullbody', 'bb_t_schoenfeld', 'bb_t_poliquin', 'bb_t_stoppani', 'bb_t_helms', 'bb_t_berkhan']);
// Программы, где прогресс это победа над прошлой записью в том же упражнении
const DIARY = new Set(['bb_t_trudel', 'bb_t_peters', 'bb_t_yates', 'bb_t_mentzer', 'bb_t_haycock']);
// Подготовка к гонке: бег и станции здесь и есть соревнование
const RACE = { cf_hybrid_race: ['row', 'run', 'wall', 'bag', 'burpee', 'sled'], cf_competition: ['row', 'run', 'rope', 'pullup', 'toes', 'handstand', 'clean', 'jerk', 'snatch', 'thruster'] };

const COMPETITION = ['squat', 'bench', 'deadlift'];
const isTest = item => item.kind === 'test' || item.kind === 'max_reps';
const plainSets = item => !item.tech || /^(Суперсет|Чередуй)/.test(item.tech);
const unit = reps => /\d (с|секунд)( |$)/.test(reps) ? 'с' : /\d м( |$)/.test(reps) ? 'м' : '';

// ---------- Роль упражнения ----------
const AREAS = {
  legs: 'бёдра и ягодицы', quads: 'переднюю часть бедра', hams: 'заднюю часть бедра', calves: 'икры', hinge: 'заднюю часть бедра, ягодицы и поясницу', glutes: 'ягодицы', chest: 'грудь и трицепс', incline: 'верх груди', fly: 'грудь без помощи трицепса',
  press: 'плечи и трицепс', side: 'плечи сбоку, они дают ширину', rear: 'заднюю часть плеч', traps: 'трапецию', down: 'широчайшие и бицепс', pullover: 'широчайшие без помощи бицепса', row: 'середину спины', biceps: 'бицепс', forearm: 'бицепс и предплечье',
  triceps: 'трицепс', abs: 'пресс', hold: 'корпус', rest: 'корпус и хват', lift: 'всё тело',
};
/** Запрет по логике программы: {lock, why} или null. lock: test это проверка, main главное движение, skill навык. */
function lockOf(program, item, x) {
  const { sport, level } = program;
  if (isTest(item)) return { lock: 'test', why: 'Сегодня проверка максимума. Она имеет смысл только в том же движении, иначе новый максимум ничего не скажет о прошлом.' };
  if (!x) return { lock: 'skill', why: 'Это упражнение особенное, равной замены ему нет.' };
  const counted = !!item.pct || ['ramp', 'heavy'].includes(item.kind);
  if (sport === 'pl' && counted && COMPETITION.includes(x.id)) {
    return { lock: 'main', why: level === 'beginner' ? 'Это соревновательное движение, и сейчас ты учишься именно ему. Похожее упражнение нагрузит мышцы, но не научит.' : 'Это соревновательное движение. Сила растёт в том, что тренируешь, и все проценты программы посчитаны от него.' };
  }
  if (sport === 'up' && (item.pct || item.kind === 'reps_pct') && program.maxes.includes(item.base) && !VARIANTS[x.id] && x.id !== 'bench_incline') {
    return { lock: 'main', why: 'В конце программы проверка этого движения, и до неё его нужно тренировать. Иначе проверка покажет отвычку, а не силу.' };
  }
  if (sport === 'cf') {
    if (x.area === 'lift' || ['muscle_up', 'muscle_up_down', 'handstand', 'ring_turn', 'ring_support', 'hang', 'pullup_chest'].includes(x.id)) return { lock: 'skill', why: 'Это навык, он растёт только от повторения. Замена поддержит мышцы, но навык не продвинет.' };
    if (counted || item.kind === 'reps_pct') return { lock: 'main', why: 'Это силовое движение программы: вес растёт по неделям и считается от твоего максимума.' };
  }
  if (sport === 'bb' && item.pct && STRENGTH.has(program.key)) return { lock: 'main', why: 'Цель этой программы не только мышцы, но и сила в самом движении, а сила растёт в том, что тренируешь.' };
  if (sport === 'hm' && item.kind === 'reps_pct' && program.focus === 'strength') return { lock: 'main', why: 'Цель программы стать сильнее именно в этом движении, в конце будет проверка.' };
  return null;
}

/** Варианты с тем же смыслом. В бодибилдинге и подсобке важна мышца, а не точка движения. */
const variantsOf = ({ sport }, item) => sport === 'bb' || sport === 'hm' || (sport === 'up' && !item.pct) ? {} : VARIANTS[moveOf(item.name)?.id] ?? {};

function roleOf(program, item, x) {
  if (!x) return 'Это движение со своей задачей в программе.';
  if (VARIANTS[x.id] && program.sport === 'pl') return `Это вариант соревновательного движения со своей задачей. ${x.about}.`;
  return `${item.pct ? 'Базовое упражнение. Оно' : 'Оно'} нагружает ${AREAS[x.area]}.`;
}

// ---------- Подходит ли замена в это место ----------
/** Почему нельзя, или null. Проверяет уровень, повторы, приём, поясницу и соседей по дню. names: что ещё стоит в этом дне. */
function conflict(program, day, item, x, y, variant = false) {
  const limit = { beginner: x.skill, intermediate: Math.max(x.skill, 2), advanced: 4 }[program.level];
  if (y.skill > limit || (y.skill === 4 && x.skill < 3)) return 'труднее по технике';
  if (day.items.some(other => other !== item && other.name !== item.name && (moveOf(other.name)?.id ?? other.name) === y.id)) return 'уже стоит в этом дне';
  if (variant) return null; // тот же присед, жим или тяга: повторы, поясница и страховка прежние
  if (unit(item.reps) && !(MOVES[y.id].area === x.area || ['farmer', 'suitcase'].includes(y.id))) return 'считается иначе';
  if (!item.pct && !item.kind && !unit(item.reps)) {
    const [low, high] = repRange(item);
    if (Math.max(low, 1) < y.low || high > y.high) return 'не для такого числа повторов';
  }
  if ((!plainSets(item) || item.rir === 0) && y.safe < Math.max(x.safe, item.rir === 0 ? 1 : 0)) return 'опасно до отказа';
  const heavyBack = day.items.some(other => other !== item && (moveOf(other.name)?.spine ?? 0) >= 2);
  if (y.spine > x.spine + 1 || (y.spine > x.spine && y.spine >= 2 && heavyBack)) return 'лишняя нагрузка на поясницу';
  const pair = item.group && day.items.filter(other => other !== item && other.group && other.group[0] === item.group[0]).map(other => moveOf(other.name)?.area);
  if (pair && y.area !== x.area && pair.includes(y.area)) return 'сосед по паре нагружает то же';
  return null;
}

/** Почему замену нельзя оставить до конца программы, или null. */
function onlyToday(program, item, x, y, k) {
  if (k < 0) return 'Надолго не стоит: пропадёт то, ради чего стоит этот вариант';
  if (LIGHT.has(y.id) && !LIGHT.has(x.id) && (program.level === 'advanced' || (program.level === 'intermediate' && item.pct))) return `Надолго не стоит: на ${program.level === 'advanced' ? 'продвинутом' : 'среднем'} уровне такой нагрузки мало`;
  const near = NEAR[`${x.area}>${y.area}`], accent = accentOf(x.id);
  if (near && !(x.area === 'incline' && ['pl', 'cf'].includes(program.sport))) return `Надолго не стоит. ${near}`;
  if (accent && accentOf(y.id) !== accent && ACCENT[accent][1].includes(program.focus)) return 'Надолго не стоит: в этой программе такой акцент главный';
  return null;
}

/** Подстановка: то же место, те же подходы и отдых, но другое движение. share: доля обычного веса. */
function replace(program, item, y, { k = 0, share = null } = {}) {
  const x = moveOf(item.name), next = { ...item, name: nameIn(program.sport, y), swapped: item.name, tip: '', loaded: !y.own || y.own === 'вес тела', harder: '' };
  if (!k) Object.assign(next, { pct: 0, base: '', kind: '', ...easier(item, x, y) });
  else if (item.pct) next.pct = item.pct * Math.abs(k);
  next.reps = withSide(next.reps, y.side);
  if (next.rir !== null && !y.own) next.note = '';
  return share ? lighten(next, share) : next;
}

/** Процент от максимума для другого движения ничего не значит. Переводим его в запас повторов, а слишком малое число повторов поднимаем. */
function easier(item, x, y) {
  const from = item.reps.replace('+', '');
  if (item.kind === 'reps_pct') return { reps: `${Math.max(y.low, 5)}–10`, rir: 2 };
  if (!item.pct && !item.kind) return { reps: from, rir: item.rir };
  const [low, high] = repRange(item), capacity = CAPACITY[item.base]?.[x?.id] ?? 1;
  const rir = item.pct ? Math.min(Math.max(Math.round(reserveAt(item.pct / capacity, high)), 1), 4) : Math.max(item.rir ?? 2, 1);
  const few = y.low > low, reps = few ? `${y.low}–${y.low + 2}` : high > y.high ? `${y.high - 2}–${y.high}` : from;
  return { reps, rir: few ? Math.max(rir, 2) : rir, sets: few ? Math.min(item.sets, 4) : item.sets };
}

function withSide(reps, side) {
  const bare = reps.replace(/ на (ногу|руку|сторону)$/, '');
  return side && /^[\d–]+( (с|м|секунд))?$/.test(bare) ? `${bare} на ${side}` : side && reps !== bare ? reps : bare;
}

/** То же упражнение, но легче: максимум по такому дню не судим. */
const lighten = (item, share) => ({ ...item, swapped: item.swapped ?? item.name, share, ...item.pct ? { pct: item.pct * share } : { rir: item.rir === null ? null : Math.max(item.rir, 4) } });

// ---------- Дни с заменами ----------
/** Замены, которые действуют в этот день: разовая важнее постоянной. */
export function swapsAt(swaps = [], week, day) {
  const now = swaps.filter(x => !x.at || (x.at[0] === week && x.at[1] === day));
  return now.filter(x => x.at || !now.some(other => other.at && other.from === x.from));
}

/** День программы с заменами. Проверку максимума не трогаем никогда. Число и порядок упражнений не меняются. */
export function swapDay(program, day, swaps) {
  if (!swaps?.length) return day;
  const items = day.items.map(item => {
    if (item.metcon) return swapCircuit(item, swaps);
    const swap = !isTest(item) && swaps.find(x => x.from === item.name);
    if (!swap) return item;
    if (swap.to === null) return { ...item, swapped: item.name, skip: true };
    if (swap.to === item.name) return swap.share ? lighten(item, swap.share) : item;
    if (program.sport === 'hm') { const next = homeItem(program, item, swap.to); return swap.share ? lighten(next, swap.share) : next; }
    const y = moveOf(swap.to) ?? { id: '', name: swap.to, names: {}, low: 1, high: 50, side: '', own: '' }; // упражнение из «Базы», которого нет в таблице
    return replace(program, item, y, { k: variantsOf(program, item)[y.id], share: swap.share });
  });
  return { ...day, items };
}

// ---------- Что предложить ----------
const LIMIT = 4;

/**
 * Замены для упражнения: {item, lock, why, role, options: [{id, name, about, minus, always}]}.
 * always: null, если замену можно оставить до конца программы, иначе причина, почему только на сегодня.
 * swaps: уже выбранные замены, чтобы одно упражнение не попало в день дважды.
 */
export function choices(program, { week, day, index }, swaps = []) {
  const plan = program.weeks[week].days[day], item = plan.items[index];
  if (item.metcon) return circuitChoices(program, item);
  const x = moveOf(item.name), others = swaps.filter(s => s.from !== item.name), shown = (w, d) => swapDay(program, program.weeks[w].days[d], swapsAt(others, w, d));
  if (program.sport === 'hm') return homeChoices(program, { week, day, index }, shown);
  const locked = lockOf(program, item, x), found = { item, role: roleOf(program, item, x), lock: locked?.lock ?? null, why: locked?.why ?? '' };
  if (!x || locked?.lock === 'test') return { ...found, options: [] };
  const variants = variantsOf(program, item);
  const ids = [...Object.keys(variants), ...PEERS[x.id] ?? []].filter((id, i, all) => all.indexOf(id) === i);
  const today = shown(week, day), places = occurrences(program, item.name, week, day);
  const options = ids.map(id => MOVES[id]).filter(y => !conflict(program, today, today.items[index], x, y, y.id in variants)).map(y => {
    const k = variants[y.id], accent = accentOf(x.id), next = replace(program, item, y, { k });
    const later = places.find(([w, d, i]) => { const there = shown(w, d); return conflict(program, there, there.items[i], x, y, y.id in variants); });
    const always = (locked && 'Только на сегодня: в следующий раз вернись к основному') || onlyToday(program, item, x, y, k) || (later && later[2] >= 0 && laterText(program, shown(later[0], later[1]), later, y)) || null;
    const minus = [accent && accentOf(y.id) !== accent ? ACCENT[accent][2] : NEAR[`${x.area}>${y.area}`], y.spine > x.spine && y.spine >= 2 && 'Пояснице будет тяжелее', y.own === 'свой вес' && !x.own && 'Вес не прибавить: расти повторами'].filter(Boolean);
    const weekly = program.weeks[week].days.some((other, d) => d !== day && other.items.some(o => moveOf(o.name)?.id === y.id));
    return { id: y.id, name: next.name, about: y.about, minus: [...new Set(minus)].slice(0, 2), always, next, weekly };
  });
  options.sort((a, b) => !!a.always - !!b.always || a.weekly - b.weekly); // сначала то, что годится надолго и не повторяет другие дни
  return { ...found, options: options.slice(0, LIMIT), places: places.length, diary: DIARY.has(program.key) };
}

/** Показывать ли у упражнения кнопку «Заменить». Проверку максимума не меняем. */
export const canSwap = ({ lock, options, moves }) => moves ? moves.length > 0 : lock !== 'test' && (options.length > 0 || !!lock);

/** Где ещё до конца программы стоит это упражнение: [[неделя, день, номер], …]. */
export function occurrences(program, name, week, day) {
  const found = [];
  for (let w = week; w < program.weekCount; w++) program.weeks[w].days.forEach((other, d) => {
    if (w === week && d <= day) return;
    const i = other.items.findIndex(x => x.name === name && !isTest(x) && !x.metcon);
    if (i >= 0) found.push([w, d, i]);
  });
  return found;
}

const laterText = (program, there, [, d], y) => there.items.some(other => moveOf(other.name)?.id === y.id)
  ? `Только на сегодня: в дне «${there.title}» это упражнение уже есть` : 'Только на сегодня: в другие недели оно не подходит по повторам или приёму';

// ---------- Дом ----------
function homeChoices(program, { week, day, index }, shown) {
  const item = program.weeks[week].days[day].items[index], locked = lockOf(program, item, { id: '', area: '' }), today = shown(week, day);
  const found = { item, role: 'Дома замену выбираю из того, что у тебя есть.', lock: locked?.lock ?? null, why: locked?.why ?? '' };
  if (locked?.lock === 'test') return { ...found, options: [] };
  const taken = there => new Set(there.items.filter(x => x.name !== item.name).map(x => x.name)), places = occurrences(program, item.name, week, day);
  const options = homePeers(program, item.name).filter(x => !taken(today).has(x.name)).map(x => {
    const clash = places.map(([w, d]) => shown(w, d)).find(there => taken(there).has(x.name));
    return { id: x.name, name: x.name, about: x.about, minus: [], next: homeItem(program, item, x.name),
      always: locked ? 'Только на сегодня: в следующий раз вернись к основному' : clash ? `Только на сегодня: в дне «${clash.title}» это упражнение уже есть` : null };
  });
  return { ...found, options: options.sort((a, b) => !!a.always - !!b.always).slice(0, LIMIT), places: places.length };
}

// ---------- Комплексы ----------
const plural = (n, [one, few, many]) => { const last = +String(n).split('–').at(-1); return last % 10 === 1 && last % 100 !== 11 ? one : [2, 3, 4].includes(last % 10) && ![12, 13, 14].includes(last % 100) ? few : many; };
const counted = (n, forms) => `${n} ${plural(n, forms)}`;
const to = (n, step) => Math.max(Math.round(n / step) * step, step);
const meters = m => m >= 1000 && m % 500 === 0 ? `${String(m / 1000).replace('.', ',')} км` : `${m} м`;

// Кардио меняем по времени работы: 200 м бега идут примерно столько же, сколько 250 м гребли или 500 м на велотренажёре, калории гребли и велотренажёра равны
const CARDIO = { row: ['Гребля', 'гребли', 250, 'гребли'], run: ['Бег', 'бега', 200, 'бега'], bike: ['Велотренажёр', 'велотренажёра', 500, 'на велотренажёре'], ski: ['Лыжный тренажёр', 'лыжного тренажёра', 250, 'на лыжном тренажёре'] };
const CAL = 13; // столько метров бега занимают столько же времени, сколько одна калория на тренажёре
function cardio(from, into) {
  const [title, of, pace] = CARDIO[from], [nextTitle, nextOf, nextPace, nextOn] = CARDIO[into];
  return text => {
    const next = text
      .replace(new RegExp(`^${title}(?=$|, темп \\{| в темпе \\{)`), nextTitle)
      .replace(new RegExp(`^Калории (на )?гребл[ие]$`), line => from === 'row' && into !== 'run' ? `Калории ${nextOf}` : line)
      .replace(new RegExp(`([\\d,]+) (км|м) ${of}(?![а-яё])`, 'g'), (_, n, u) => `${meters(to(parseFloat(n.replace(',', '.')) * (u === 'км' ? 1000 : 1) * nextPace / pace, 50))} ${nextOn}`)
      .replace(new RegExp(`(\\d+) (калори[а-яё]+) ${of}(?![а-яё])`, 'g'), (_, n, word) => into === 'run' ? `${meters(to(n * CAL, 50))} бега` : `${n} ${word} ${nextOf}`)
      .replace(new RegExp(`((?:минут|секунд)[а-яё]*) ${of}(?![а-яё])`, 'g'), `$1 ${nextOf}`);
    return next === text ? text : next.replace(/,? (в темпе|темп) \{(row|run)[^}]*\}/, ', то же усилие'); // темп гребли для другого тренажёра ничего не значит
  };
}
/** «12 запрыгиваний на тумбу» → «12 зашагиваний на тумбу». title: название без числа, times: во сколько раз больше повторов, чтобы работа шла столько же. */
const reps = (find, title, forms, times = 1) => text => text
  .replace(new RegExp(`([\\d–]+) ${find}( \\{[^}]*\\})?`, 'g'), (_, n) => counted(n.replace(/\d+/g, x => x * times), forms))
  .replace(new RegExp(`^${find}$`, 'i'), title);
/** Та же работа, но с гантелями вместо штанги. */
const bells = (find, tail = ' с гантелями') => text => text.replace(new RegExp(`(${find}) \\{[^}]*\\}`, 'gi'), `$1${tail}`);
const W = '[а-яё]*';

const CIRCUIT = {
  row: { name: 'Гребля', to: { bike: ['Велотренажёр', 'Столько же времени и то же усилие, ноги работают сильнее', cardio('row', 'bike')], run: ['Бег', 'Расстояние подобрано так, чтобы работа шла столько же времени', cardio('row', 'run')], ski: ['Лыжный тренажёр', 'Столько же времени, больше работают руки и пресс', cardio('row', 'ski')] } },
  run: { name: 'Бег', to: { row: ['Гребля', 'Расстояние подобрано по времени, без удара по ногам', cardio('run', 'row')], bike: ['Велотренажёр', 'Расстояние подобрано по времени, без удара по ногам', cardio('run', 'bike')] } },
  bike: { name: 'Велотренажёр', to: { row: ['Гребля', 'Столько же калорий или минут, спина тоже работает', cardio('bike', 'row')], run: ['Бег', 'Расстояние подобрано так, чтобы работа шла столько же времени', cardio('bike', 'run')] } },
  rope: { name: 'Двойные прыжки', skill: true, to: { single: ['Одиночные прыжки', 'Их вдвое больше, чтобы работа шла столько же времени', reps(`двойн${W} прыж${W}`, 'Одиночные прыжки', ['одиночный прыжок', 'одиночных прыжка', 'одиночных прыжков'], 2)] } },
  box: { name: 'Запрыгивания', to: { step: ['Зашагивания на тумбу', 'То же движение без прыжка: меньше удар по ногам', reps(`запрыгиван${W} на тумбу`, 'Зашагивания на тумбу', ['зашагивание на тумбу', 'зашагивания на тумбу', 'зашагиваний на тумбу'])] } },
  step: { name: 'Зашагивания', to: { lunge: ['Обратные выпады', 'Те же мышцы, тумба не нужна', reps(`зашагиван${W}( на тумбу)?`, 'Обратные выпады', ['обратный выпад', 'обратных выпада', 'обратных выпадов'])] } },
  burpee: { name: 'Бёрпи', to: { soft: ['Бёрпи без прыжка', 'Тот же круг движений, но без прыжка и удара', text => text.replace(/бёрпи(?! (с прыжком|через|без))/gi, '$& без прыжка')] } },
  wall: { name: 'Броски мяча', to: { thruster: ['Трастеры с лёгкими гантелями', 'Тот же присед с выталкиванием вверх, мяч не нужен', reps(`броск${W} мяча( в стену)?`, 'Трастеры с лёгкими гантелями', ['трастер с лёгкими гантелями', 'трастера с лёгкими гантелями', 'трастеров с лёгкими гантелями'])] } },
  swing: { name: 'Махи гирей', to: { bell: ['Махи гантелью', 'То же движение, гантель держи двумя руками за один край', text => text.replace(/(мах[а-яё]*) гирей/gi, '$1 гантелью')],
    rdl: ['Румынская тяга с гантелями', 'То же движение тазом, но спокойно и без рывка', reps(`мах${W} гирей`, 'Румынская тяга с гантелями', ['румынская тяга с гантелями', 'румынские тяги с гантелями', 'румынских тяг с гантелями'])] } },
  pullup: { name: 'Подтягивания', skill: true, to: { ring: ['Тяга к кольцам', 'Та же тяга с весом тела, нагрузку меняет наклон', reps(`подтягиван${W}( до груди)?`, 'Тяга к кольцам', ['тяга к кольцам', 'тяги к кольцам', 'тяг к кольцам'])], band: ['Подтягивания с резинкой', 'То же движение, резинка помогает', text => text.replace(/подтягиван[а-яё]*(?! до)(?=,|$)/gi, '$& с резинкой')] } },
  ring: { name: 'Тяга к кольцам', to: { bells: ['Тяга гантелей в наклоне', 'Та же тяга к поясу, кольца не нужны', reps(`тяг${W} к кольцам`, 'Тяга гантелей в наклоне', ['тяга гантелей в наклоне', 'тяги гантелей в наклоне', 'тяг гантелей в наклоне'])] } },
  handstand: { name: 'Отжимания в стойке', skill: true, to: { bells: ['Жим гантелей вверх', 'Тот же жим вверх, стойка не нужна', reps(`отжиман${W} в стойке на руках`, 'Жим гантелей вверх', ['жим гантелей вверх', 'жима гантелей вверх', 'жимов гантелей вверх'])],
    pike: ['Отжимания уголком', 'Тот же жим веса тела вверх, ноги на полу', reps(`отжиман${W} в стойке на руках`, 'Отжимания уголком', ['отжимание уголком', 'отжимания уголком', 'отжиманий уголком'])] } },
  pushup: { name: 'Отжимания', to: { bench: ['Отжимания с рук на скамье', 'То же движение, но легче', text => text.replace(/отжиман[а-яё]*(?=,|$)/gi, '$& с рук на скамье')] } },
  toes: { name: 'Подъёмы ног к перекладине', skill: true, to: { knees: ['Подъёмы коленей в висе', 'Тот же пресс в висе, но легче', reps(`подъём${W} ног( к перекладине)?`, 'Подъёмы коленей в висе', ['подъём коленей в висе', 'подъёма коленей в висе', 'подъёмов коленей в висе'])],
    crunch: ['Скручивания', 'Пресс на полу, перекладина не нужна. Повторов вдвое больше', reps(`подъём${W} ног( к перекладине)?`, 'Скручивания', ['скручивание', 'скручивания', 'скручиваний'], 2)] } },
  knees: { name: 'Подъёмы коленей в висе', to: { crunch: ['Скручивания', 'Пресс на полу, перекладина не нужна. Повторов вдвое больше', reps(`подъём${W} коленей в висе`, 'Скручивания', ['скручивание', 'скручивания', 'скручиваний'], 2)] } },
  thruster: { name: 'Трастеры', to: { bells: ['Трастеры с гантелями', 'То же движение, штанга не нужна', bells(`трастер${W}`)] } },
  clean: { name: 'Взятия', to: { bells: ['Взятия гантелей на грудь', 'То же движение, штанга не нужна', text => bells(`взяти${W} и толчк${W}`)(text.replace(/(взяти[а-яё]*)( в стойку)? \{[^}]*\}/gi, '$1 гантелей на грудь'))] } },
  jerk: { name: 'Толчки', to: { bells: ['Толчки гантелей', 'То же движение, штанга не нужна', text => /взяти/i.test(text) ? text : bells(`толчк${W}`, ' гантелей')(text)] } },
  push: { name: 'Жимовые швунги', to: { bells: ['Швунги с гантелями', 'То же движение, штанга не нужна', bells(`швунг${W}`)] } },
  snatch: { name: 'Рывки', to: { bells: ['Рывки гантели', 'То же движение одной рукой, руки меняй', text => text.replace(/(рывк[а-яё]*)( в стойку)? \{[^}]*\}/gi, '$1 гантели')] } },
  pull: { name: 'Становая тяга', to: { bells: ['Становая тяга с гантелями', 'То же движение, штанга не нужна', bells(`станов${W} тяг${W}`)] } },
  sled: { name: 'Толкание саней', to: { hill: ['Быстрая ходьба в горку', 'Ноги работают столько же времени, сани не нужны', text => text.replace(/(\d+) м толкания саней/g, (_, m) => m >= 40 ? '1 минута быстрой ходьбы в горку' : '30 секунд быстрой ходьбы в горку')] } },
  bag: { name: 'Мешок', to: { bells: ['Гантели вместо мешка', 'Та же работа, но держать удобнее', text => text.replace(/прогулк[а-яё]+ с мешком( в обнимку)?/gi, 'прогулка с гантелями у груди').replace(/с мешком/gi, 'с гантелями').replace(/подъём([а-яё]*) мешка на плечо/gi, 'подъём$1 гантелей на плечи')] } },
};
// Проверку, день старта и станции гонки не меняем: сравнить результат будет не с чем
const FIXED = /либо | или |на время|на максимум|прикидк|регламент|станци|тест|турнир|старта|Гимнастика/i;
const MOVE = 'move:';

function rewrite(work, swaps) {
  return work.map(line => FIXED.test(line) ? line : swaps.reduce((text, { from, to: into }) => CIRCUIT[from.slice(MOVE.length)]?.to[into.slice(MOVE.length)]?.[2](text) ?? text, line));
}

function swapCircuit(item, swaps) {
  const mine = swaps.filter(x => x.from.startsWith(MOVE) && x.to?.startsWith(MOVE));
  if (!mine.length) return item;
  const work = rewrite(atHome(item.metcon.work, mine), mine.filter(x => !isHome(x.from)));
  return work.every((line, i) => line === item.metcon.work[i]) ? item : { ...item, swapped: 'Комплекс', metcon: { ...item.metcon, work } };
}

// В домашнем комплексе движения записаны названиями: {@Приседания без веса}
const HOME = `${MOVE}@`, isHome = id => id.startsWith(HOME);
const atHome = (work, swaps) => work.map(line => line.replace(/\{@([^}]+)\}/g, (all, name) => { const x = swaps.find(one => one.from === HOME + name); return x ? `{@${x.to.slice(HOME.length)}}` : all; }));

function homeMoves(program, work) {
  const { moves } = program.shelf, names = [...new Set(work.flatMap(line => [...line.matchAll(/\{@([^}]+)\}/g)].map(x => x[1])))], like = (a, b) => a && b && a.unit === b.unit && (a.kind === 'load') === (b.kind === 'load');
  return names.map(name => ({ from: HOME + name, name, options: homePeers(program, name).filter(x => !names.includes(x.name) && like(moves[name], moves[x.name])).slice(0, 4).map(({ name: other, about }) => {
    const swap = { from: HOME + name, to: HOME + other };
    return { id: swap.to, name: other, about, minus: [], lines: atHome(work, [swap]).filter((line, i) => line !== work[i]), always: null };
  }) })).filter(x => x.options.length);
}

/** Название движения и его замены по записи {from, to}. */
export const circuitNames = ({ from, to: into }) => {
  if (isHome(from)) return [from.slice(HOME.length), into.slice(HOME.length)];
  const x = CIRCUIT[from.slice(MOVE.length)]; return [x?.name ?? '', x?.to[into.slice(MOVE.length)]?.[0] ?? ''];
};

/** Движения комплекса, которые можно заменить: {item, moves: [{from, name, options}]}. */
function circuitChoices(program, item) {
  const { work } = item.metcon;
  const moves = program.sport === 'hm' ? homeMoves(program, work) : program.sport === 'cf' ? Object.entries(CIRCUIT).map(([key, x]) => ({ from: MOVE + key, name: x.name, options: Object.entries(x.to).map(([id, [name, about]]) => {
    const swap = { from: MOVE + key, to: MOVE + id }, next = rewrite(work, [swap]), lines = next.filter((line, i) => line !== work[i]), start = text => text.replace(/^[\d–]+ /, '').toLowerCase().slice(0, 7);
    const doubled = next.some((line, i) => line === work[i] && start(line) === start(name)); // такое движение в круге уже есть
    const always = program.key in RACE && RACE[program.key].includes(key) ? 'Только на сегодня: на старте будет именно это движение'
      : x.skill && program.level === 'advanced' ? 'Только на сегодня: это навык, он растёт только от повторения' : null;
    return { id: swap.to, name, about, minus: x.skill && program.level === 'intermediate' ? ['Сам навык от замены не растёт'] : [], lines, doubled, always };
  }).filter(x => x.lines.length && !x.doubled) })).filter(x => x.options.length) : [];
  return { item, lock: null, why: '', role: 'Комплекс держится на времени и тяжести. Меняем движение так, чтобы работа шла столько же.', moves, options: [] };
}

// ---------- Для «Что-то беспокоит»: выбор делает js/joints.js, а годится ли он в это место, решают правила отсюда ----------
/** Запрет программы для этого места: test, main, skill или null. */
export const lockAt = (program, item) => lockOf(program, item, program.sport === 'hm' ? { id: '', area: '' } : moveOf(item.name))?.lock ?? null;

/** Название упражнения x из «Базы», под которым его понимает подстановка, или null, если в этой программе оно невозможно. */
export const planName = (program, x) => program.sport === 'hm' ? x.plan.find(name => program.shelf.moves[name]) ?? null : [x.name, ...x.plan].find(name => moveOf(name)?.id === x.id) ?? null;

/** Почему упражнение name не встанет на место item, или null. */
export function misfit(program, day, item, name) {
  if (program.sport === 'hm') return day.items.some(other => other !== item && other.name === name) ? 'уже стоит в этом дне' : null;
  const x = moveOf(item.name), y = moveOf(name);
  return !y ? 'неизвестное упражнение' : x ? conflict(program, day, item, x, y, y.id in variantsOf(program, item)) : null;
}

/** Замена движения в комплексе: {from, to} или null, если само не выйдет. move: ключ из CIRCUIT или домашнее название, into так же. */
export function circuitSwap(program, item, move, into) {
  if (program.sport !== 'hm') {
    const option = circuitChoices(program, item).moves.find(x => x.from === MOVE + move)?.options.find(x => x.id === MOVE + into);
    return option ? { from: MOVE + move, to: option.id } : null;
  }
  const { moves } = program.shelf, a = moves[move], b = moves[into], inside = name => item.metcon.work.some(line => line.includes(`{@${name}}`));
  return a && b && a.unit === b.unit && (a.kind === 'load') === (b.kind === 'load') && inside(move) && !inside(into) ? { from: HOME + move, to: HOME + into } : null;
}
