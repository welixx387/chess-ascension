export type Lesson = {
  title:string; goal:string; need:string; theory:string[]; mistake:string; drill:string;
  fen:string; line:string; note:string; quiz:[string,string,string,string,string][]; theme:string;
  ply?:number; branches?:string[]; source?:string; url?:string;
};
export type Module={id:number; title:string; level:number; lessons:{id:string;title:string;free:boolean}[]};
export type Puzzle={id:string;fen:string;line:string;rating:number;tags:string[];url:string};
export type GradeQuestion={id:string; prompt:string; options?:string[]; fen?:string; answer:string; explanation:string; criterion?:"mate"};
export type Plan="free"|"pro"|"lifetime";
