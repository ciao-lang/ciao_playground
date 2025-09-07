// Helper for menus
function menu_h(str) { // menu header
  return { k:'', n:`<div style="font-weight: bold">${str}</div>` };
}
function menu_hlink(str, href) { // menu header with link
  return { k:'', n:`<a style="padding-left:0px;" href="${href}"><div style="font-weight: bold">${str} &#8599;</div></a>` };
}
function menu_i(str, file) { // menu indented item
  return { k:file, n:'&#x1F4C4; '+str };
}

export const example_list = [
  // TODO: move this collection of links outside the code?
  //       also, point to a tutorial (an ALD)

  // ---------------------------------------------------------------------------
  // TRADITIONAL PROLOG: 
  menu_h("Traditional Prolog"),
  menu_i('Population query', 'core/examples/general/population_query.pl'),
  menu_i('Simple puzzle', 'lpdoc/examples/puzzle.pl'),
  menu_i('Bignums', 'core/examples/general/bignums.pl'),
  // menu_i('Boyer Prover', 'core/examples/general/boyer.pl'),
  menu_i('Crypto-multiplication', 'core/examples/general/crypt.pl'),
  // menu_i('Fibonacci', 'core/examples/general/fib.pl'),
  // menu_i('Fast Fourier Transform', 'core/examples/general/fft.pl'),
  // menu_i('Guradians puzzle', 'core/examples/general/guardians.pl'),
  // menu_i('Jugs puzzle', 'core/examples/general/jugs.pl'),
  menu_i('Knights puzzle', 'core/examples/general/knights.pl'),
  menu_i('N Queens', 'core/examples/general/nqueens.pl'),
  // menu_i('Poly', 'core/examples/general/poly.pl'),
  menu_i('Primes', 'core/examples/general/primes.pl'),
  menu_i('Quick-sort', 'core/examples/general/qsort.pl'),
  // menu_i('Takeuchi', 'core/examples/general/tak.pl')
  // ---------------------------------------------------------------------------
  // 99 problems
  menu_hlink("99 Prolog problems", "https://cliplab.org/logalg/doc/99problemsALD.html/"),
  // ---------------------------------------------------------------------------
  // ALDs
  menu_hlink("Documents", "/ciao/build/doc/ciao_playground.html/ciao_playground_embedding.html"),
  menu_i('Minimal notebook', 'lpdoc/examples/min_ald.md'), 
  // menu_i('min_ald.lpdoc', 'lpdoc/examples/min_ald.lpdoc'),  // For testing with .lpdoc suffix
  menu_i('Simple puzzle', 'lpdoc/examples/puzzle_ald.md'),
  menu_i('Factorial exercise', 'lpdoc/examples/factorial_peano_iso.md'),
  menu_i('Slides example', 'lpdoc/examples/slides_fairsr.md'),
  // ---------------------------------------------------------------------------
  // Functional: 
  menu_hlink("Functional notation", "/ciao/build/doc/ciao.html/fsyntax_doc.html"),
  menu_i('Population query', 'core/examples/general/population_query_f.pl'),
  menu_i('Simbolic derivation', 'core/examples/general/derivf.pl'),
  menu_i('Naive reverse', 'core/library/fsyntax/examples/revf.pl'),
  menu_i('Factorial', 'core/library/fsyntax/examples/factf.pl'),
  menu_i('Lazy Fibonacci', 'core/library/fsyntax/examples/lazyex.pl'),
  // ---------------------------------------------------------------------------
  // SR: 
  menu_hlink("Search rules", "/ciao/build/doc/ciao.html/bf_doc.html"),
  menu_i('Peano arithmetic', 'core/library/sr/examples/peano.pl'),
  // ---------------------------------------------------------------------------
  // Documentation: /ciao/build/doc/lpdoc.html/
  // menu_i('<div style="color:var(--header); background-color:var(--bg)"> Documentation</div>', ''),
  // ---------------------------------------------------------------------------
  // menu_i('ctest_math.pl', 'lpdoc/examples/test_math.pl'),
  // ---------------------------------------------------------------------------
  // Assertions: (Just types, modes, etc. for now)
  menu_hlink("Modes, types, etc.", "/ciao/build/doc/ciaopp_tutorials.html/tut_assrts.html"),
  // menu_i('incompatible_type_base.pl', 'ciaopp/examples/assrt-tutorial/incompatible_type_base.pl'),
  // menu_i('incompatible_type_base_f.pl', 'ciaopp/examples/assrt-tutorial/incompatible_type_base_f.pl'),
  // menu_i('incompatible_type_f_error.pl', 'ciaopp/examples/assrt-tutorial/incompatible_type_f_error.pl'),
  // menu_i('incompatible_type_f_fixed.pl', 'ciaopp/examples/assrt-tutorial/incompatible_type_f_fixed.pl'),
  menu_i('QSort - some warnings', 'ciaopp/examples/assrt-tutorial/qsort_noassrt_warnings.pl'),
  menu_i('QSort - nowarnings', 'ciaopp/examples/assrt-tutorial/qsort_noassrt_nowarnings.pl'),
  menu_i('QSort - assertions verified', 'ciaopp/examples/assrt-tutorial/qsort_assrt_det.pl'),
  menu_i('QSort - may fail detected', 'ciaopp/examples/assrt-tutorial/qsort_det_may_fail.pl'),
  menu_i('QSort - nondet detected', 'ciaopp/examples/assrt-tutorial/qsort_det_nondet.pl'),
  menu_i('Qsort - doccomments', 'ciaopp/examples/assrt-tutorial/qsort_modes_doccomments_det.pl'),
  // menu_i('revf_n_o_det_error.pl', 'ciaopp/examples/assrt-tutorial/revf_n_o_det_error.pl'),
  // menu_i('revf_n_o_det_error.pl', 'ciaopp/examples/assrt-tutorial/revf_n_o_det_error.pl'),
  // menu_i('revf_n_o_det_verified.pl', 'ciaopp/examples/assrt-tutorial/revf_n_o_det_verified.pl'),
  // menu_i('revf_n_ub_det_error.pl', 'ciaopp/examples/assrt-tutorial/revf_n_ub_det_error.pl'),
  // menu_i('revf_n_ub_det_verified.pl', 'ciaopp/examples/assrt-tutorial/revf_n_ub_det_verified.pl'),
  // ---------------------------------------------------------------------------
  // Constraints:
  menu_hlink("Constraints (clpfd)", "/ciao/build/doc/ciao.html/clpfd_doc.html"),
  menu_i('Send more money', 'core/examples/general/money_clpfd.pl'),
  menu_i('Sudoku', 'core/examples/general/sudoku_clpfd.pl'),
  menu_i('N Queens', 'core/examples/general/nqueens_clpfd.pl'),
  // ---------------------------------------------------------------------------
  // Etc.:
  menu_hlink("More...", "/documentation.html")
];
