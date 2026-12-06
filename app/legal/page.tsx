import {manualCheckoutInfo} from "@/lib/manual-payments";
import Link from "next/link";
export const metadata={title:"Условия и лицензии"};
export default async function Page(){
 const {seller}=await manualCheckoutInfo();
 return <section className="wrap subpage legal"><div className="page-title"><span className="kicker">CHESS ASCENSION</span><h1>Условия и лицензии</h1></div>
 <h2>Открытый запуск</h2><p>Бесплатные уроки, тренажёр и анализ доступны без оплаты. Учебные уровни ориентировочные, внутренние оценки не являются спортивными званиями.</p>
 <h2>Оплата и реквизиты</h2>{seller ? <>
  <p>Продавец {seller.name}. ИНН {seller.inn}. Банк для перевода {seller.bank}.</p>
  <p>Покупка оформляется в аккаунте Chess Ascension разовым переводом по реквизитам заказа. PRO открывает учебную программу на 30 дней с подтверждения поступления, LIFETIME даёт постоянный доступ к купленной программе. Автоматического продления нет.</p>
  <p>Цена указана до перевода. После перевода отправь заявку из того же аккаунта. Доступ открывается после сверки поступления. Чтобы получить чек, сообщить о проблеме с оплатой или обратиться за возвратом, напиши на <a href={"mailto:"+seller.email}>{seller.email}</a> и укажи код заказа.</p>
 </>:<p>Продажи приостановлены. Перед запуском здесь появятся сведения о продавце, условия оплаты и контакт для возвратов.</p>}
 <h2>Тактические задачи</h2><p>Позиции из <a href="https://database.lichess.org/#puzzles">Lichess Open Database</a> доступны на условиях CC0. Задачи маркированы источником.</p>
 <h2>Анализ профилей</h2><p>Источники публичных результатов и партий — <a href="https://www.chess.com/club/chess-com-developer-community">Chess.com</a> и <a href="https://lichess.org/api">Lichess</a>. Chess Ascension — независимый проект.</p>
 <h2>Движок и библиотеки</h2><p>Stockfish.js 19 Lite Single распространяется по GPLv3. Доступны <a href="/licenses/stockfish-GPLv3.txt">текст лицензии</a>, <a href="https://github.com/nmrugg/stockfish.js/tree/0d5dd7944f88c817c07a26bc4fb1905d5f9c46d6">соответствующие исходники и инструкции сборки</a>, <a href="/engine/stockfish-19-lite-single.js">JS</a> и <a href="/engine/stockfish-19-lite-single.wasm">WASM</a>.</p>
 <p><a href="/licenses/chessjs-BSD.txt">Chess.js, BSD</a> · <a href="/licenses/react-chessboard-MIT.txt">react-chessboard, MIT</a> · <a href="/licenses/Onest-OFL.txt">Onest, OFL</a> · <a href="/licenses/Playfair-OFL.txt">Playfair Display, OFL</a></p>
 <p><Link href="/privacy">Сведения о конфиденциальности</Link></p>
 </section>;}
