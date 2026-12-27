/**
 * 物理大PK - 108課綱高中三年段物理複習測驗型別定義
 */

/** 高中年段代碼：高一必修、高二選修、高三選修 */
export type GradeLevel = 'grade10' | 'grade11' | 'grade12';

/** 難度星級：聚焦高中複習（1=★基礎, 2=★★段考；保留 3 型別相容舊題庫） */
export type DifficultyLevel = 1 | 2 | 3;

/** 遊戲與學習模式 */
export type GameMode = 'bot_pk' | 'solo_timer' | 'room_pk' | 'mistake_drill';

/** 應用程式主要導覽分頁 */
export type ActiveTab = 'lobby' | 'concepts' | 'weakness' | 'leaderboard';

/** 測驗題型分類（供結算重試保留原設定） */
export type QuizTypeKey = 'standard' | 'conceptual' | 'gsat' | 'mistake';

/**
 * 108 課綱章節定義
 */
export interface ChapterInfo {
  id: string;
  grade: GradeLevel;
  gradeLabel: string;
  volumeTitle: string;
  code: string;
  title: string;
  botName: string;
  botTitle: string;
  description: string;
}

/**
 * 觀念黑板圖解類型（34 堂課 1 對 1 專屬圖解）
 */
export type DiagramType =
  // 高一必修 (7)
  | 'quark_four_forces'
  | 'g10_newton_inertia'
  | 'kepler_laws'
  | 'oersted_right_hand'
  | 'em_induction_spectrum'
  | 'photoelectric_quantum'
  | 'energy_mass_equivalence'
  // 高二選修 I・II (17)
  | 'si_dimensions'
  | 'uncertainty_ruler'
  | 'displacement_numberline'
  | 'uniform_accel_vt'
  | 'vertical_throw_symmetry'
  | 'horizontal_projectile'
  | 'projectile_parabola'
  | 'circular_shm_projection'
  | 'newton_force_block'
  | 'friction_elevator'
  | 'gravity_field_profile'
  | 'satellite_binary_energy'
  | 'impulse_momentum_cm'
  | 'vertical_circle_energy'
  | 'collision_1d'
  | 'kinetic_theory_gas'
  | 'thermo_pv_first_law'
  // 高三選修 III~V (10)
  | 'standing_wave_string'
  | 'wave_doppler'
  | 'optics_refract_lens'
  | 'double_slit_diffraction'
  | 'electrostatics_capacitor'
  | 'dc_circuit_bridge'
  | 'lorentz_cyclotron'
  | 'electromagnetic_induction'
  | 'bohr_energy_levels'
  | 'nuclear_binding_halflife'
  // 一課多圖的子圖類型（由多主題合併圖拆出，各自獨立渲染；舊合併類型保留相容）
  | 'kinetic_gas_box'
  | 'maxwell_speed_distribution'
  | 'thermo_pv_work'
  | 'thermo_first_law'
  | 'bohr_energy_levels_true'
  | 'bohr_quantization'
  | 'nuclear_binding_energy'
  | 'radioactive_halflife';

/**
 * 黑板子圖：一堂課可有多張各自獨立的圖（各自標題與說明），
 * 不再把多個主題擠進同一張 SVG 的左右半邊。
 */
export interface LessonDiagram {
  diagramType: DiagramType;
  /** 子圖標題（經 MathText 渲染） */
  title?: string;
  /** 子圖說明（經 MathText 渲染） */
  caption: string;
}

/**
 * 觀念教學 (黑板課堂) 資料結構
 */
export interface ConceptLesson {
  id: string;
  chapterId: string;
  grade: GradeLevel;
  code: string;
  title: string;
  /** 主圖類型（相容舊資料；有 diagrams 時以 diagrams 為準） */
  diagramType: DiagramType;
  /** 主圖說明（相容舊資料；有 diagrams 時各子圖用自己的 caption） */
  boardCaption: string;
  /** 一課多圖：多張子圖依序各自渲染成獨立黑板 */
  diagrams?: LessonDiagram[];
  summaryHtmlParts: {
    text: string;
    bold?: boolean;
  }[];
  formulas: string[];
  keyTakeaway: string;
}

/**
 * 物理測驗題目結構
 */
export interface PhysicsQuestion {
  id: string;
  chapterId: string;
  chapterCode: string;
  chapterTitle: string;
  grade: GradeLevel;
  difficulty: DifficultyLevel;
  stem: string;
  options: string[];
  correctIndex: number;
  /** 簡短秒殺詳解（完美呈現圖 7 的黃底重點風格） */
  shortExplanation: string;
  /** 核心公式（用於進階展開詳解） */
  keyFormula: string;
  /**
   * 完整推導步驟。
   * 原始題庫若與 shortExplanation 完全相同，匯總時會改由
   * keyFormula＋shortExplanation 句構生成編號步驟（見 curriculum-data），
   * 不再與短解重複顯示；此時 detailedStepsGenerated 為 true。
   */
  detailedSteps: string;
  /** detailedSteps 是否為匯總層生成的步驟拆解（非題庫原撰推導） */
  detailedStepsGenerated?: boolean;
  /** 常見易錯陷阱 */
  commonTrap: string;
  /** 是否為純觀念釐清題（零計算，純考定義、物理圖像與因果關係） */
  isConceptual?: boolean;
  /** 歷屆學測年度（例如 110 ~ 115 代表 110~115 學年度學測自然科物理考題） */
  gsatYear?: number;
  /**
   * 對應觀念黑板 ID。
   * 匯總後保證存在於 CONCEPT_LESSONS 且其 chapterId 與本題 chapterId 相同，
   * 供章節統計與錯題推薦使用；跨章的原始內容連結改存下方兩欄。
   */
  conceptId?: string;
  /**
   * 先備觀念黑板 ID：原始連結指向較早年段／章節的觀念
   * （例：高三光電效應題的先備為高一光電效應課）。
   * 與 conceptId 區分，避免跨章連結污染章節統計。
   */
  prerequisiteConceptId?: string;
  /**
   * 延伸觀念黑板 ID：原始連結指向較晚年段／章節的觀念
   * （例：仿學測題以高三都卜勒課延伸說明紅移）。
   * 與 conceptId 區分，避免跨章連結污染章節統計。
   */
  relatedConceptId?: string;
  /**
   * 概念群組 ID（抽題互斥用）：保留原始內容觀念，
   * 同群組題目視為近重複，同一場 10 題優先不重複抽取。
   * 一般題等於 conceptId；跨章題等於 prerequisite／related 指向的原始觀念。
   */
  conceptGroupId?: string;
}

/**
 * 單題作答紀錄
 */
export interface QuestionAttempt {
  question: PhysicsQuestion;
  selectedIndex: number | null;
  isCorrect: boolean;
  timeSpentSec: number;
  earnedScore: number;
  botEarnedScore: number;
  botCorrect: boolean;
}

/**
 * 單次對戰或練習總結
 */
export interface QuizSummary {
  mode: GameMode;
  playerNickname: string;
  playerScore: number;
  playerCorrectCount: number;
  totalQuestions: number;
  botName: string;
  botScore: number;
  botCorrectCount: number;
  isVictory: boolean;
  chapterId: string;
  difficulty: DifficultyLevel;
  attempts: QuestionAttempt[];
  completedAt: string;
  /** 房間 ID（僅好友對戰模式） */
  roomId?: string | null;
  /** 真人對手是否已完成全部題目（好友對戰結算同步用） */
  opponentFinished?: boolean;
  /** 保留原始題型與篩選設定，確保再練一次不會跳題型 */
  retryConfig?: {
    quizType: QuizTypeKey;
    gsatFilter?: 'all' | 'chapter' | 115 | 114 | 113 | 112 | 111 | 110;
  };
}

/**
 * 對戰勝負場次統計
 */
export interface PkBattleStats {
  totalMatches: number;
  wins: number;
}

/**
 * 弱點分析矩陣單一儲存格統計資料 (章節 × 難度)
 */
export interface MatrixCellStat {
  chapterId: string;
  difficulty: DifficultyLevel;
  totalAttempts: number;
  correctAttempts: number;
}

/**
 * 錯題本收錄項目
 */
export interface MistakeItem {
  questionId: string;
  chapterId: string;
  difficulty: DifficultyLevel;
  lastSelectedIndex: number | null;
  wrongCount: number;
  lastUpdated: string;
}
