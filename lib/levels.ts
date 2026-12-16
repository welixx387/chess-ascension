export const placementNames=["Основы","Начальный","Средний","Продвинутый","Эксперт","Мастерство","Высший"];
export const LEVELS = [
  ["Beginner","0–400","Правила и первые решения"],
  ["Novice","400–800","Тактика и безопасность короля"],
  ["Intermediate","800–1200","Расчёт, дебют и структура"],
  ["Advanced","1200–1600","Планы, атака и защита"],
  ["Expert","1600–2000","Эндшпили и позиционный анализ"],
  ["Mastery","2000–2200","Самоанализ и модельные партии"],
  ["Elite","2200+","Мастерский практикум и аттестация"]
] as const;
export const levelOf = (id:number) => id===1?0:id<=5?1:id<=10?2:id<=17?3:id<=22?4:id<=28?5:6;
export const THEMES:Record<string,string> = {
 fork:"Вилка",pin:"Связка",skewer:"Сквозной удар",hangingPiece:"Незащищённая фигура",discoveredAttack:"Вскрытое нападение",doubleCheck:"Двойной шах",sacrifice:"Жертва",deflection:"Отвлечение",attraction:"Завлечение",interference:"Перекрытие",clearance:"Освобождение поля",intermezzo:"Промежуточный ход",trappedPiece:"Ловушка фигуры",kingsideAttack:"Атака на королевском фланге",queensideAttack:"Атака на ферзевом фланге",exposedKing:"Открытый король",mateIn1:"Мат в 1",mateIn2:"Мат в 2",mateIn3:"Мат в 3",backRankMate:"Мат по последней горизонтали",smotheredMate:"Спёртый мат",defensiveMove:"Защита",quietMove:"Тихий ход",advantage:"Преимущество",crushing:"Решающий перевес",equality:"Спасение позиции",endgame:"Эндшпиль",pawnEndgame:"Пешечный эндшпиль",rookEndgame:"Ладейный эндшпиль",bishopEndgame:"Слоновый эндшпиль",knightEndgame:"Коневой эндшпиль",queenEndgame:"Ферзевый эндшпиль",queenRookEndgame:"Тяжёлые фигуры",opening:"Дебют",middlegame:"Миттельшпиль",promotion:"Превращение",long:"Длинный расчёт",veryLong:"Глубокий расчёт",castling:"Рокировка",enPassant:"Взятие на проходе"
};
