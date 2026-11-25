:- use_package([assertions]).

:- doc(filetype, documentation).

:- doc(title, "Using the Ciao Prolog Playground").

:- doc(module,"

@cindex{playground, using}
@cindex{playground, key bindings}

@section{Getting started}

@begin{itemize}

@item The [Ciao Prolog Playground](/playground) can be easily accessed
      from the Ciao main site:
      [https://ciao-lang.org/playground](https://ciao-lang.org/playground).
      This will open by default the last program or notebook being
      edited, or a small example.

@item You can also start the playground by opening in your browser a
      URL obtained with the @key{Share!} button (see below) containing
      a program or notebook.

@item You can also open the playground and load at the same time a file from a URL by
      appending to @tt{https://ciao-lang.org/playground/} a @tt{#}
      symbol and the URL of the code or document to be loaded. E.g., the following notebook: 
      [https://ciao-lang.org/playground/#https://github.com/ciao-lang/lpdoc/blob/master/examples/factorial_peano_iso.md](https://ciao-lang.org/playground/#https://github.com/ciao-lang/lpdoc/blob/master/examples/factorial_peano_iso.md): the notebook is opened in @em{presentation mode} and can be edited with the edit button on the top right).

@item To open the playground with the LPTP theorem prover incorporated use:
      [https://ciao-lang.org/playground/lptp.html](https://ciao-lang.org/playground/lptp.html)
      (subject to change). This also allows developing notebooks, slides, etc. with
      LPTP runnable cells (do @key{New document} for an example).

@item There are other Ciao-based playgrounds available, such as the
      [s(CASP) playground](/playground/scasp.html); and new ones can
      be easily created.

@end{itemize}

@section{Areas}
@cindex{areas}

The [Ciao Prolog Playground](/playground) includes a number of areas,
most of which are editable (note that the arrangement of the areas is
configurable):

@begin{itemize}

@item The @bf{editor area} @cindex{editor area}
  (left area, or top if the window is narrow)
  is an editor for the @bf{program} or @bf{notebook-style document}. Users can
  add their code into this editor and modify it there. Programs can be
  loaded into the system's top level (see below), where they can be
  run by entering queries at the prompt. Documents are processed in
  the top level and rendered in the preview area (see below). If the
  document contains runnable examples these can be executed there.

@item The @bf{top-level area} @cindex{top-level area} (on the right,
  or bottom if the window is narrow) is where most communication with
  the system takes place. The top-level first shows @tt{Loading
  Ciao...}  while the system is loading its dependencies.  When the
  top-level is completely ready to use, it will show the prompt @tt{?-
  }. Now programs can be loaded and queries issued. This area is also
  an editor that allows, e.g., editing the query, recalling previous
  queries, etc.

@item The @bf{preview area} @cindex{preview area} is where documents
  or program documentation are rendered. This preview area (and other
  areas) can be also used for other graphical program output.

  The preview area can also be shown as a @em{single window} in
  @bf{presentation mode} (@key{⛶} button, see below).

@end{itemize}

@section{Buttons and functionality}

@begin{description}

@item{@key{Area selector}} Allows selecting which areas are visible.

@item{@key{New}} Erases all previous content from the editor and
 allows loading a small sample program or document.  This also
 switches the new content in the editor area to be treated as a
 program (@key{New code}, @tt{.pl}) or as a document (@key{New code},
 @tt{.md} / @tt{.lpdoc}).


@item{@key{File}} 

   @begin{description}

   @item{@key{Open local file}} Lets you upload Prolog code (@tt{.pl}
   file) or a document (@tt{.md} or @tt{.lpdoc} file) from your local
   file system. This action also erases all previous content present
   in the editor. The playground will switch to program mode or
   document mode depending on the type of file uploaded.

   @item{@key{Open from URL}} Same as above but allows loading from a URL.

   @item{@key{Save locally (download)} (@key{Ctrl}-@key{x} +
   @key{Ctrl}-@key{s})} Allows downloading the code or document
   written in the playground directly to your file system.
   @cindex{saving}

   @end{description}

@item{@key{Examples}} Allows loading a number of examples of programs
  and notebooks (active logic documents) to get started.
  @cindex{examples}
  @cindex{notebook examples}
  @cindex{program examples}

@item{@key{.pl} / @key{.md} (Playground mode)} Indicates if the
  playground is in code (@key{.pl}) or document (@key{.md})
  development mode. It also allows toggling between these two modes.
  @cindex{selecting playground modes}
  @cindex{playground modes, selecting}

@item{@key{Load} (@key{Ctrl}-@key{c} + @key{l})} In code mode, loads
  the program in the editor area into the top level. It compiles it
  and, in case there are any errors, they are printed in top-level
  area and highlighted in the editor. Once you click this button, you
  can ask queries about your code in the top-level. @cindex{loading
  programs}

@comment{🔎}
@item{@key{🐞} (Debug, @key{Ctrl}-@key{c} + @key{d})} In code mode,
  load code source in debug mode and enable tracing the control flow
  of the program for subsequent queries. Clicking again turns debug
  mode off.  See the debugger documentation for more information.
  @cindex{debugging programs}

@item{@key{📖} (Preview documentation, @key{Ctrl}-@key{c} + @key{D})}

   @begin{itemize}

   @item In code mode (@key{.pl}) generate and preview the
   documentation for the code in the editor area using
   @apl{LPdoc}. @cindex{documenting programs}

   @item In document mode (@key{.md}) process the document source in
   the editor it in the top level and render it in the preview area
   using LPdoc. If the document contains runnable examples these can
   be executed there.

   @end{itemize}

@comment{@key{⇱⇲}}
@item{@key{⛶} (Toggle presentation mode)}
  Switches to a full window view of
  the document or any other content of the preview area. In this view:
  @cindex{presentation mode}
  @cindex{full-screen mode}
  @cindex{slides}
  @cindex{slides presentation mode}

  @begin{itemize}
  @item The small tab at the top center allows returning to the
  editor mode (it also shows the header and the menus again when they
  have been hidden).

  @item The rectangular @key{▭} icon switches to @em{slides
  presentation mode}, where each document section is presented as a
  separate slide.

  @item In slides presentation mode, @key{Right arrow}, @key{Space} or
  @key{N} go forward (to the next step of the slide, or to the next
  slide), @key{Left arrow} or @key{P} go back; @key{,} and @key{.} go
  to the first and the last slide; finally, @key{ESC} exits
  slides mode.  Note that while the cursor is in an editor or a
  toplevel the key strokes go there. To issue the commands to move
  through slides click first any part of the slide outside an editor
  or toplevel.  @end{itemize}

@comment{↻}
@item{@key{⚡} (Toggle on-the-fly mode)} If turned on, documents are
  rendered interactively, as they are edited, and programs are also
  processed in this way.  Program errors and warnings are then shown
  on the code as it is being modified, or the results of editing a
  document source are shown progressively as the document is edited.
  This button is highlighted when on-the-fly mode is on. 

@item{@key{👥} (Collaboration mode)} This button allows establishing 
collaborative editing sessions.

@begin{itemize}

@item Pressing the button opens a dialog in which a session ID can be
      input (a default value is proposed, but can be changed).

@item The user initiating the collaboration can input a new ID (e.g.,
      the name of the course, the classroom, etc.) and this ID can be
      given to the recipients which can then enter it also using the
      collaboration button, to join the session.

@item When connected to a session the ID is shown next to the @key{👥}
      symbol. This ID shows in green if the connection is up and red
      otherwise.

@item Pressing the collaboration button again disconnects from the
      collaboration session.

@end{itemize}

Collaboration sessions can be very useful for example in education
environments. For example, students can be asked to write some code or
write some document and can then show it to the class from their
computer.  Students can have, e.g., two playgrounds open, one in which
they are doing their work, and another which is in a collaborative
session with the instructor's computer, which is being shown on the
projector (o shared online). A given student can paste his or her
solution in the collaborative session and both the instructor and the
student can make changes.


@item{@key{Share!}} Is an alternative form of save, very useful for
  sharing!:

   @begin{itemize}

   @item In code mode (@key{.pl}) it copies into the clipboard a
   shareable link which, when clicked, will open a playground with the
   current state of the program loaded in the editor area.
   @cindex{sharing programs}

   @item In document mode (@key{.md}) it copies into the clipboard a
   shareable link which, when clicked, will open directly
   the rendered document, which can then also be edited. 
   @cindex{sharing documents}

   @end{itemize}

   These links can be sent by email, embedded in other documents, etc.
   See also [adding links to runnable examples and notebooks to
   arbitrary
   documents](/ciao/build/doc/ciao_playground.html/ciao_playground_embedding.html).

@comment{ % begin comment
@begin{alert} 
Currently all tests are required to set the default timeout to 0 by
adding a @tt{timeout(0)} global property, e.g.:

@begin{verbatim}
:- test is(X,2+3) => (X=5) + timeout(0).
@end{verbatim}

(We are currently working on a solution for this issue.)
@end{alert}
% end comment }

@item{@key{Abort query}} This button will appear below the top-level
  when running a query that is taking too long. It terminates the
  query currently running.
  @cindex{aborting}


  @begin{alert} 
  This button fully terminates the Ciao worker executing the Ciao
  process, so it may take a some time to reload dependencies after
  aborting. The code in the editor area will be reloaded into the
  top-level.
  @end{alert}

@end{description}

@section{Additionally}

In addition, in the @key{...} pull-down the following can be
selected (in document mode, only the query time limit):

@begin{description}

@item{@key{Run tests} (@key{Ctrl}-@key{c} + @key{u})} Loads the unit test library
  (@lib{unittest}) into the top-level and runs any unit tests (test
  assertions) that may appear in the code.  @cindex{running tests}

@item{@key{Analyze and check assertions} (@key{Ctrl}-@key{c} + @key{V})} Analyze
  the program and perform compile-time checking of the assertions
  (types, modes, determinacy, ...) in the current module (using
  CiaoPP).
  @cindex{checking assertions}
  @cindex{assertions, checking}
  @cindex{program verification}

@item{@key{Analyze and check assertions (w/output)}} Same as above, but
 also show in a separate area the results of analysis, i.e., the
 program annotated with the analysis results.
  @cindex{analysis output}

@item{@key{Specialize code} (@key{Ctrl}-@key{c} + @key{O})} Run the CiaoPP
 specializer (partial evaluator) on the code in the editor area.
  @cindex{specialization}
  @cindex{partial evaluation}

@item{@key{Browse analysis/checking/optimizing options}} Open the
 CiaoPP graphical menu for selecting different options for analysis,
 assertion checking, and optimization.
  @cindex{analysis options}
  @cindex{verification options}

@item{@key{Query time limit}} Provides choices for how long a query
 may run before it is aborted. The choice is remembered, for all the pages of
 the site. When a query is aborted the top level is restarted, so that
 the code has to be loaded again. A runnable cell in a document can
 give its queries a time limit of their own (with @tt{timeout=}, see
 the LPdoc manual).
  @cindex{time limit of queries}
  @cindex{query time limit}
@end{description}

Also, in modes that include the LPTP theorem prover: 

@begin{description}

@item{@key{LPTP}} Open the LPTP menu for processing files, selecting
 tactics, debugging, listing facts and definitions, etc.

  @cindex{lptp}
  @cindex{theorem proving}

@end{description}

@section{Key bindings}

The playground has two sets of key bindings, which can be chosen at
the bottom of the @em{Edit} menu: @em{Emacs} key bindings, and the
@em{OS} key bindings. The latter are those of the system the
playground is running on, shown in the menu as @em{macOS},
@em{Windows}, or @em{GNU/Linux} key bindings (e.g., @key{Cmd}-@key{c}
and @key{Cmd}-@key{v} on a Mac, or @key{Ctrl}-@key{c} and
@key{Ctrl}-@key{v} on Windows or GNU/Linux, to copy and paste). The
Emacs ones are used by default on a Mac, where they do not get in the
way of the OS ones, which use @key{Cmd}, and the OS ones
elsewhere. The choice is kept by the browser, and also applies to the
runnable code of the documents of the same site.

The @em{Edit} menu has the most used editing commands, and the menus
and buttons show the keys of their commands in the set in use. The
rest are listed below, classified by functionality.

On Windows or GNU/Linux, the Emacs key bindings use @key{Ctrl} for
their @key{Ctrl} keys, so that the OS ones that use it (to copy,
paste, etc.) are not available; and some of them, such as
@key{Ctrl}-@key{n} or @key{Ctrl}-@key{w}, are kept by the browser for
itself.

@subsection{Editing key bindings}

These commands and bindings, those of the Emacs set, are useful for
editing and moving around in the editor area, top levels, etc. (with
the OS key bindings, those of the system are used). @key{Meta} is
@key{Alt} (@key{Option} on a Mac).

Moving around:

@begin{itemize}
@item @key{Ctrl}-@key{a}, @key{Ctrl}-@key{e} - beginning, end of the line.
@item @key{Ctrl}-@key{f}, @key{Ctrl}-@key{b} - forward, backward a character.
@item @key{Ctrl}-@key{n}, @key{Ctrl}-@key{p} - next, previous line.
@item @key{Meta}-@key{f}, @key{Meta}-@key{b} - forward, backward a word.
@item @key{Meta}-@key{<}, @key{Meta}-@key{>} - beginning, end of the text.
@item @key{Ctrl}-@key{v}, @key{Meta}-@key{v} - next, previous page.
@item @key{Ctrl}-@key{l} - show the line of the cursor in the middle;
  again, at the top; again, at the bottom.
@item @key{Meta}-@key{g} + @key{g} - go to a line.
@item @key{Ctrl}-@key{s}, @key{Ctrl}-@key{r} - search.
@item @key{Meta}-@key{%} - search and replace.
@end{itemize}

The region:

@begin{itemize}
@item @key{Ctrl}-@key{Space} (or @key{Ctrl}-@key{@@}) - set the mark: the
  keys above that move the cursor (and the arrows) then select from it,
  until @key{Ctrl}-@key{g}, an edit, a click, or the region is killed
  or copied. (On a Mac, @key{Ctrl}-@key{Space} may be the shortcut
  for changing the input source, in the keyboard settings.)
@item @key{Ctrl}-@key{g} - deactivate the mark.
@item @key{Ctrl}-@key{x} + @key{Ctrl}-@key{x} - exchange the cursor and the mark.
@item @key{Ctrl}-@key{x} + @key{h} (or @key{Ctrl}-@key{x} + @key{Ctrl}-@key{p}) - select all.
@end{itemize}

Killing and yanking (as cut and paste):

@begin{itemize}
@item @key{Ctrl}-@key{w} - kill the region (or the selected text).
@item @key{Meta}-@key{w} - copy the region.
@item @key{Ctrl}-@key{k} - kill the rest of the line, or the end of the
  line if there is nothing left but blanks. Several in a row make one
  kill.
@item @key{Meta}-@key{d}, @key{Meta}-@key{Backspace} - kill the word
  after, before the cursor.
@item @key{Ctrl}-@key{y} - yank (paste) the last kill, or what was
  copied elsewhere (e.g., in another window) after it.
@item @key{Meta}-@key{y} - right after @key{Ctrl}-@key{y}, replace what
  was yanked by the kill before, and so on.
@end{itemize}

Kills are also copied to the clipboard, to paste them elsewhere. Text
copied elsewhere is added to the kill ring by @key{Ctrl}-@key{y}, as in
Emacs, if the browser lets the clipboard be read (it may ask for
permission first, or show a @em{Paste} button to click; this is done
only when something may have been copied since the last time, e.g.,
after going to another window); it can also be pasted as usual (e.g.,
@key{Cmd}-@key{v} on a Mac). With a region,
each of the @key{Meta} keys can also be typed as @key{Esc} followed by
the key, as in @key{Esc} + @key{w}.

Other editing:

@begin{itemize}
@item @key{Ctrl}-@key{d} - delete the character to the right (@key{Ctrl}-@key{h} begins the
  help commands, see below).
@item @key{Ctrl}-@key{t} - transpose the characters around the cursor.
@item @key{Ctrl}-@key{o} - insert a line after the current position.
@item @key{Ctrl}-@key{m} - insert a line below.
@item @key{Ctrl}-@key{x} + @key{Ctrl}-@key{u}, @key{Ctrl}-@key{x} +
  @key{Ctrl}-@key{l} - selected text to upper, lower case.
@item @key{Meta}-@key{;} - comment/uncomment the current line or the selected lines.
@item @key{Ctrl}-@key{/}, @key{Ctrl}-@key{_}, @key{Ctrl}-@key{x} + @key{u}, @key{Ctrl}-@key{z} - undo.
@end{itemize}

@subsection{Help from the manuals}

The elements that the manuals define (predicates, properties, regular
types, declarations, libraries) are completed, and described, in the
editor (when editing a document, in its blocks of Ciao code) and in
the top level:

@begin{itemize}
@item Resting the mouse on a name shows its usage and a short
  description, with a link to its manual page. For a call, the
  definition with its number of arguments is chosen.
@item @key{Ctrl}-@key{h} + @key{Ctrl}-@key{i} (@key{Ctrl}-@key{c} +
  @key{Ctrl}-@key{i} in the top level), or @key{Ctrl}-@key{Space} with
  the OS key bindings, completes the name being written. Choosing a
  predicate writes it with its arguments, to be filled in (with
  @key{Tab} to go from one to the next).
@item @key{Ctrl}-@key{h} + @key{S}, or @key{Shift}-@key{F1} with the OS
  key bindings, shows in the preview the manual entry for the name at
  the cursor, with links to the other definitions of the same name.
  What the preview showed before comes back with the @em{Back} link at
  the top, @key{Esc}, or the close button of the pane.
@end{itemize}

The last two are also in the @em{Edit} menu. The manuals are those of
the site from which the playground is served.

@subsection{Code processing key bindings}

These commands perform Ciao or filesystem-related actions, with the
keys of the Emacs set and those of the OS set (with @key{Cmd} on a
Mac, @key{Ctrl} elsewhere):

@begin{itemize}

@item @key{Ctrl}-@key{x} + @key{Ctrl}-@key{s}, or @key{Cmd}-@key{s} - save file (same as menu).
@item @key{Ctrl}-@key{c} + @key{l}, or @key{Cmd}-@key{Enter} - load code into top-level (same as button).
@item @key{Ctrl}-@key{x} + @key{o} - move to another playground area (Emacs set only).

@end{itemize}

These commands perform actions on the source code: 

@begin{itemize}

@item @key{Ctrl}-@key{c} + @key{d}, or @key{Shift}-@key{Cmd}-@key{d} - (un)debug source code (same as button). 
@item @key{Ctrl}-@key{c} + @key{D}, or @key{Shift}-@key{Cmd}-@key{Enter} - preview documentation (same as button).
@item @key{Ctrl}-@key{c} + @key{u}, or @key{Shift}-@key{Cmd}-@key{e} - run any tests in the source code (same as menu).
@item @key{Ctrl}-@key{c} + @key{V}, or @key{Shift}-@key{Cmd}-@key{a} - analyze and check assertions in source code (same as menu).
@item @key{Ctrl}-@key{c} + @key{O}, or @key{Shift}-@key{Cmd}-@key{o} - run specializer on source code (same as menu).

@end{itemize}


@section{Specific key bindings for the top-level}

The top-level area includes some key bindings of its own:

@begin{itemize}
@item @key{Meta}-@key{p}, @key{Meta}-@key{n} - previous, next query in
history (with the Emacs key bindings, also @key{Esc} + @key{p},
@key{Esc} + @key{n}, as in Emacs).
@item @tt{Up arrow}, @tt{Down arrow} - previous, next query in history,
with the OS key bindings. With the Emacs ones they move the cursor, as
@key{Ctrl}-@key{p} and @key{Ctrl}-@key{n} do, as in Emacs. In the
query cells of documents they also move the cursor, and go on to the
cells above and below.
@item @key{Ctrl}-@key{c} + @key{Ctrl}-@key{c}, or @key{Esc} - abort
the current query, if there is any running.
@end{itemize}

@begin{alert} 

Aborting a query fully terminates the Ciao worker executing the Ciao
process in the browser, so it may take some time to reload
dependencies after aborting. The code present in the left (or top)
window will be reloaded to the top-level.

@end{alert}

@section{Specific key bindings for LPTP}

These are in the Emacs set only (with the OS key bindings, the
commands are in the LPTP menu).

@begin{itemize}

@item @key{Ctrl}-@key{c} + @key{i} + @key{s} - Send buffer. 
@item @key{Ctrl}-@key{c} + @key{i} + @key{g} - Get buffer. 
@item @key{Ctrl}-@key{c} + @key{i} + @key{G} - Send and get buffer. 
@item @key{Ctrl}-@key{c} + @key{i} + @key{a} - Tactic: auto. 
@item @key{Ctrl}-@key{c} + @key{i} + @key{c} - Tactic: case. 
@item @key{Ctrl}-@key{c} + @key{i} + @key{o} - Tactic: comp. 
@item @key{Ctrl}-@key{c} + @key{i} + @key{e} - Tactic: elim. 
@item @key{Ctrl}-@key{c} + @key{i} + @key{x} - Tactic: ex. 
@item @key{Ctrl}-@key{c} + @key{i} + @key{f} - Tactic: fact. 
@item @key{Ctrl}-@key{c} + @key{i} + @key{i} - Tactic: ind. 
@item @key{Ctrl}-@key{c} + @key{i} + @key{q} - Tactic: indqf. 
@item @key{Ctrl}-@key{c} + @key{i} + @key{t} - Tactic: tot. 
@item @key{Ctrl}-@key{c} + @key{i} + @key{u} - Tactic: unfold. 
@item @key{Ctrl}-@key{c} + @key{i} + @key{b} - Debug. 
@item @key{Ctrl}-@key{c} + @key{i} + @key{l} - List facts. 
@item @key{Ctrl}-@key{c} + @key{i} + @key{d} - Print definition. 
@item @key{Ctrl}-@key{c} + @key{i} + @key{m} - Mark formula. 

@end{itemize}

@section{Some playground characteristics and current limitations}

In this platform the Ciao system code (binaries) and libraries are
downloaded into your browser and all code is executed locally. This
has the advantage that no connection is required other than this
initial download, no server is necessary, etc. Also note that with
this approach no information about your code or document will be
uploaded or gathered.

Please also be aware of some current limitations of the playground
with respect to a full, native installation of the Ciao system:

@begin{itemize}

@item To reduce download times, only a subset of the libraries are
  loaded by default.

@comment{Currently this platform is limited to 32-bit binaries,}

@item The playground runs around 2-3x slower than native binaries, and
  offers a subset of POSIX features. Also, some Prolog libraries that
  depend on 3rd-party binaries (via the foreign interface) may not be
  currently available.

@item The top level currently has some limitations regarding the
  loading of some packages, portraying answers, and others. We are
  actively working on all of these and are adding functionality
  continuously.

@item To save space, only a subset of the analyses (abstract domains)
  and the capabilities of CiaoPP for program verification (assertion
  checking, etc.) and optimization are currently available.

@end{itemize}

Please @bf{ask us} if some useful library or feature is missing; if
technically possible, we will add it. In any case, for intensive use
we recommend [installing Ciao Prolog natively](/install.html), for
improved performance and full features.

").

/* 
% TODO: experimental, document and extend (ciaowasm) foreign_js

@section{Prolog to JavaScript interface}

@cindex{playground, javascript output}

Taking advantage of the web environment and its capabilities, users
can run JavaScript code from their Ciao Prolog code and interact with
the browser. For example, they can employ the browser's
@tt{alert} feature with a predicate like this one:

@begin{verbatim}
:- use_package(foreign_js).
:- export(alert/1).
alert(Str) :- js_call(alert(string(Str))).
js_def(alert("x"), [], "alert(x);").
@end{verbatim}

Other functionalities include accessing the HTML to create a new
@tt{div}, adding images and videos, or printing tables and other
figures.

@section{Outputting html from programs}

@cindex{playground, html output}

Html code that is generated by programs (using, e.g., the PiLLoW
library) can be easily rendered in the top level area ...

*/
