:- use_package([assertions]).

:- doc(filetype, documentation).

:- doc(title, "Creating Documents with Editable and Runnable Examples").

:- doc(module,"The [Ciao Prolog Playground](/playground) provides
several easy ways for @em{creating documents with editable and
runnable examples}. This includes:

@begin{itemize}

@item Creating @bf{Active Logic Documents}: notebooks containing
  @em{embedded runnable Prolog code examples}, that can be edited,
  queried, etc.

@item Embedding links to runnable examples and notebooks in arbitrary
 documents.

@end{itemize}

@cindex{playground, direct access}
@cindex{playground, runnable examples}
@cindex{playground, links to notebooks}
@cindex{runnable examples}

@section{Creating notebooks: Active Logic Documents (ALDs)}

The playground allows easily generating Active Logic Documents (ALDs):
@bf{notebooks} containing @bf{embedded runnable Prolog code examples},
that can be edited, queried, etc.

@begin{note} This is an example of a simple exercise:

@begin{enumerate} @item Click on
@href{/playground/#/playground/examples/factorial_peano_iso.md}{this
  link} to open it.

@item Click on the small tab at the top center to edit the document
  in the playground.

@item See [the playground usage
  page](/ciao/build/doc/ciao_playground.html/ciao_playground_using.html)
  for other functionality available.

@item In particular, clicking the @key{Share!} button will @bf{copy
  into the clipboard} a link that can be used to open the
  document. This link can be sent by email, embedded in notes, etc.

@end{enumerate}
@end{note}


ALD notebooks are very useful for developing @bf{tutorials, exercises, 
slides, manuals, etc.} and in general any kind of document with
runnable Prolog examples. The source for these documents is in (LPdoc)
markdown and they can be easily shared, as shown in the example
above. The documents and the embedded code run locally on the user's
browser, without the need for a server. This provides many advantages
such as @em{scalability to any number of users, privacy, efficiency,}
etc.

This functionality is provided by an integration of @apl{LPdoc} with
the playground. The [**Including Editable and runnable
examples**](/ciao/build/doc/lpdoc.html/Runnables.html) and
[**Documentation markdown language**](/ciao/build/doc/lpdoc.html/Markdown.html) chapters of the
LPdoc manual provide a description of the markdown syntax and other
commands that can be used in ALDs.

@comment{allowing runnable and editable code blocks
in @apl{LPdoc} generated program documentation.}



@section{Inserting in arbitrary documents links to runnable examples and notebooks} 

Links to the playground that auto-upload examples or notebooks can be easily
included in any document (slides, manuals, emails, books, web sites, tutorials,
articles, spreadsheets, class exercises, etc.) provided the tool used for editing allows
including links to URLs. This includes Google Docs, Jupyter notebooks,
Word, Powerpoint, LaTeX, Pages, Keynote, HTML, Org mode, web site
generators, etc., etc.

The URL to be included in the link can easily be obtained as follows:

@begin{note} 
@begin{enumerate} 
@item Paste or upload the example program into the @bf{playground editor}.
@item Click the @key{Share!} button. This will @bf{copy into the clipboard}
a link to an instance of the playground with the program included.
@item Go to the document with the example and @bf{insert the link} in the
document as a URL.
@end{enumerate}
@end{note}

The examples are stored in the documents themselves (URI-encoded) and
do not need to be uploaded to (or edited in) any server.

Now, if one clicks on this link, the playground will be opened with
the example program loaded.

For example,
@href{https://ciao-lang.org/playground/?code=%25%20Try%3A%20%20%3F-%20is_in_list%28X%2C%5B1%2C2%2C3%5D%29.%0A%0Ais_in_list%28X%2C%5BX%7C_%5D%29.%0Ais_in_list%28X%2C%5B_%7CT%5D%29%20%3A-%0A%20%20%20%20%20%20is_in_list%28X%2CT%29.}{this link}
(@em{obtained as described above}) opens the playground and loads into its
editor the following program:

@begin{verbatim}
% Try:  ?- is_in_list(X,[1,2,3]).

is_in_list(X,[X|_]).
is_in_list(X,[_|T]) :-
      is_in_list(X,T).
@end{verbatim}

And, @href{https://ciao-lang.org/playground/?code=%5Ctitle%20A%20member%20look-alike%0A%0A%60%60%60ciao%20%7Brunnable%7D%0A%3A-%20module%28_%2C_%29.%0A%0Ais_in_list%28X%2C%5BX%7C_%5D%29.%0Ais_in_list%28X%2C%5B_%7CT%5D%29%20%3A-%0A%20%20%20%20%20%20is_in_list%28X%2CT%29.%0A%60%60%60%0ALoad%20%28press%20%2A%2A%3F%2A%2A%29%20and%20try%20for%20example%3A%0A%0A%60%60%60ciao%20%7Brunnable%7D%0A%3F-%20is_in_list%28X%2C%5B1%2C2%2C3%5D%29.%0A%60%60%60%0A&ext=.md}{this link} (@em{also obtained as described above}) opens
the following notebook:

@begin{verbatim}
\\title A member look-alike

```ciao {runnable}
:- module(_,_).

is_in_list(X,[X|_]).
is_in_list(X,[_|T]) :-
      is_in_list(X,T).
```
Load (press **?**) and try for example:

```ciao {runnable}
?- is_in_list(X,[1,2,3]).
```
@end{verbatim}


@begin{alert} @bf{Caveats:} Be aware that large code snippets may
exceed the default maximum sizes for URI length (e.g., configure a
larger size like @tt{LimitRequestLine 100000} in @tt{httpd.conf}).

For links to arbitrary size files you can also embed a link to the full
source code using @tt{#} as follows: @tt{https://ciao-lang.org/playground/#<URL>}. 
E.g., for GitHub, @tt{https://ciao-lang.org/playground/#<GITHUBURL>}, such as in 
@href{https://ciao-lang.org/playground/#https://github.com/ciao-lang/ciao/blob/master/core/examples/general/tak.pl}{this link}.
@end{alert}

We show below some examples of this embedding for different source formats.

@subsection{Word}

This is a simple example in Word (note: image below not clickable, open the pdf below instead):

@image{append_word_simple_cropped}

This is the [word file](/playground/examples/append_word_simple.docx), here [exported to pdf](/playground/examples/append_word_simple_cropped.pdf).

@subsection{LaTeX}

It is easy to embed in any LaTeX document links that will load code
and notebooks into the playground, by simply using the standard LaTeX
hyperlink commands (@tt{\\\\href}, @tt{\\\\url}, etc.), pasting into
them the links obtained from the playground.

@begin{itemize}

@item This is a [simple example](/playground/examples/append_latex_simple.tex), 

@comment{@includecode{append_latex_simple.tex}}

@item and this is [the pdf output](/playground/examples/append_latex_simple.pdf) generated from it.

@end{itemize}

@bf{The} @tt{prologrun} @bf{package:}

In addition, a useful style file,
[prologrun.sty](/playground/examples/prologrun.sty), is provided in
the playground [@tt{examples}](/playground/examples) directory.

@begin{itemize}

@item This is a
      [tutorial](/playground/examples/prologrun_tutorial.pdf) with
      some illustrative examples of its use,

@item which have been generated from this [LaTeX source
      file](/playground/examples/prologrun_tutorial.tex).

@end{itemize}


The @tt{prologrun} package provides the following commands:

@begin{itemize}

@item 
@begin{verbatim}
\\begin{prolog}
  ...Prolog code...
\\end{prolog}
@end{verbatim}
or 
@begin{verbatim}
\\begin{ciao}
  ...Prolog code...
\\end{ciao}
@end{verbatim}

Can be used for listing code with syntactic coloring (no run link).

Note: this and the rest of the formatting environments below can
take @tt{lstlistings} options such as, e.g.:
@begin{verbatim}
\\begin{prolog}[basicstyle=\\ttfamily\\small,numbers=left]
  ...Prolog code...
\\end{prolog}
@end{verbatim}

@item
@begin{verbatim}
\\usepackage[nociaoenv]{prologrun}
@end{verbatim}

If the @tt{nociaoenv} option is present the
@tt{\\\\begin\\{ciao\\}}/@tt{\\\\end\\{ciao\\}} environment will not be
defined. This is useful if defining a @tt{\\\\ciao} command to avoid
the name clash.

@item
@begin{verbatim}
\\prologinput[<lst-opts>]{<file>}  or  \\ciaoinput[<lst-opts>]{<file>}
@end{verbatim}

File-based versions of the @tt{prolog}/@tt{ciao} environments,
analogous to @tt{\\\\lstinputlisting}. Typeset code read from
@tt{<file>} with syntactic coloring (no run link).

@item
@begin{verbatim}
\\begin{prolog}[runlink]
  ...Prolog or ALD notebook code...
\\end{prolog}
@end{verbatim}

Adding the @tt{runlink} option to any of the above typesets the code
@em{and} includes a button to run it in the playground, generating the
link automatically from the code (and also setting
@tt{\\\\thenormalizedlink}, see below).  It works for the @tt{prolog}
and @tt{ciao} environments and for @tt{\\\\prologinput} and
@tt{\\\\ciaoinput}, and combines with all the other options, e.g.:

@begin{verbatim}
\\begin{ciao}[runlink,numbers=left,filename=append.pl]
\\prologinput[runlink]{append.pl}
@end{verbatim}

@tt{runlink=false} is also accepted, and is the same as leaving the
option out.  Listings without the option are unaffected in every way.

@item
@begin{verbatim}
\\ciaoinline{<Code>} or \\prologinline{<Code>}
@end{verbatim}

Can be used for typesetting Prolog code inline with syntactic
coloring.

@item
@begin{verbatim}
\\begin{prologrunlink}
%   ...Prolog or ALD notebook code...
\\end{prologrunlink}
@end{verbatim}

Typesets the code and includes a button to run it in the playground.
It generates the link automatically from the code
(and also sets @tt{\\\\thenormalizedlink}, see below).
This is the same as @tt{\\\\begin\\{prolog\\}[runlink]} above, which is
now the preferred way of writing it; this environment is kept
unchanged for backwards compatibility.

@item
@begin{verbatim}
\\prologinputrunlink[<lst-opts>]{<file>}
@end{verbatim}

File-based version of @tt{prologrunlink}. Typesets the code read from
@tt{<file>} and includes a button to run it in the playground. The URL
is generated automatically from the file contents; the playground
extension (@tt{.pl}, @tt{.md}, etc.) is taken from the file's own
extension, so no @tt{\\\\setciaoplaygroundext} call is needed.
Same as @tt{\\\\prologinput[runlink]\\{<file>\\}}, and likewise kept
for backwards compatibility.

@item
@begin{verbatim}
\\setciaoplaygroundext{.md}
@end{verbatim}

Sets the mode the playground will be opened in
(e.g., .pl for Prolog code, .md for ALD notebooks).
Should be set correctly before any link-generating command.

This is however only the fallback. Whenever the name of the source
file is known, its own extension is used instead, so that @tt{.md}
files open as ALD notebooks and @tt{.pl} files as Prolog code with no
@tt{\\\\setciaoplaygroundext} call needed. The name is known either
because the command takes a file (@tt{\\\\prologinputrunlink},
@tt{\\\\geninputcodelink}) or because one was supplied for an
environment (see @tt{\\\\prologrunfilename} below).

@item
@begin{verbatim}
\\begin{prolog}[runlink,ext=.md]
@end{verbatim}

The extension can also be set for a single command or environment, by
giving an @tt{ext=<ext>} option among its @tt{[<lst-opts>]} --
@tt{ext} being also the name of the field it sets in the generated
URL. This is mostly useful when no file name is available.  It
overrides both of the above, and, unlike
@tt{\\\\setciaoplaygroundext}, it applies to that one command or
environment only: the global value stays exactly as it was and is
still in force afterwards.  Both @tt{.md} and @tt{md} are accepted,
and @tt{ciaoplaygroundext=<ext>} is accepted as a long-form alias.

@item
@begin{verbatim}
\\prologrunsavefilenames{off}   or  \\prologrunsavefilenames{on}
@end{verbatim}

Turns off (or on) the recording of source file names in the generated
URLs. It is @em{on} by default. While on, every generated URL carries
an extra @tt{filename=<name>} field holding the name of the file the
code came from, with the path exactly as given, i.e., relative to the
directory where LaTeX is run. This lets the playground show the
original file name instead of a generic one.

The commands that already take a file (@tt{\\\\prologinputrunlink},
@tt{\\\\geninputcodelink}) use their own file argument for this. The
environments that do not (@tt{prologrunlink}, @tt{gencodelink}) take
the name from @tt{\\\\prologrunfilename} or from a
@tt{filename=<name>} option, as described next; if neither is given,
no @tt{filename=} field is emitted for them.

@item
@begin{verbatim}
\\prologrunfilename{<name>}
@end{verbatim}

Supplies the source file name for the next @tt{prologrunlink} or
@tt{gencodelink} environment, which have no file argument of their
own. It applies only to that next environment. Passing
@tt{filename=<name>} among that environment's @tt{[<lst-opts>]} does
the same thing and takes precedence over it, e.g.:

@begin{verbatim}
\\begin{prologrunlink}[basicstyle=\\ttfamily\\small,filename=hello.pl]
%   ...Prolog or ALD notebook code...
\\end{prologrunlink}
@end{verbatim}

The @tt{filename=<name>} option is also accepted by
@tt{\\\\prologinputrunlink} and @tt{\\\\geninputcodelink}, where it
overrides the file argument, for the case where the file being read
differs from the name that should appear in the URL. All of this has
no effect while @tt{\\\\prologrunsavefilenames\\{off\\}} is in force.

Note that supplying the name also settles the mode the playground
opens in, since the extension is taken from it: with
@tt{\\\\prologrunfilename\\{notes.md\\}} the link opens as an ALD
notebook.  If the name carries no extension at all the fallback
described under @tt{\\\\setciaoplaygroundext} applies.

@item
@begin{verbatim}
\\begin{prolog}[runlink,layout={E,T},menus=hidden]
@end{verbatim}

Other options indicate how the playground opened by the link is shown,
similarly to how the corresponding fields with the same names in the
playground URLs do: @tt{layout=} gives the panes, using the keys of
the layout menu of the playground (@tt{E} for the editor, @tt{T} for
the toplevel, and @tt{P}, @tt{Pt} or @tt{Pw} for the preview, normal,
tall or wide); @tt{presentation=yes} or @tt{no} says whether the
playground opens in presentation mode (this is done by default for
documents); @tt{menus=hidden} hides the header and the menus above the
editor; @tt{slides=yes} opens the preview of a document in slide
mode, and if @tt{page=<n>} is given, at slide @tt{<n>}; and
@tt{theme=light}, @tt{dark} or @tt{system} gives the theme it is
shown in, instead of the one chosen by the reader (which is left as
it is). Since a comma
separates the options, a layout of more than one pane is written in
braces, as above. The values are passed as is, and it is the
playground that checks them. The same options can be given to the
runnable code blocks of lpdoc documents.

@item
@begin{verbatim}
\\setciaoplaygroundview{layout={E,T},menus=hidden}
@end{verbatim}

Provides defaults for the options above, affecting all the links
generated after it. Each option given to a command or environment
takes precedence over its default. Each call replaces the defaults set
by the previous one, so that @tt{\\\\setciaoplaygroundview\\{\\}}
removes them. Links given with @tt{\\\\codelink} are left as they are.

@item
@begin{verbatim}
\\begin{prolog}[runlink,autoload]
@end{verbatim}

The @tt{autoload} and @tt{autorun} options are accepted by all the
commands and environments above, but have no effect on the LaTeX
output: neither the listing nor the link changes. They are meant for
the tools that convert a document into an LPdoc (HTML) one, where they
become the attributes of the same names of its runnable code blocks.
There, the code of a block marked @tt{autoload} is loaded when the
page is loaded, and a query marked @tt{autorun} is run then, in the
order of the page, so that each one can use what the blocks before it
define (@tt{autoload} applies to code and @tt{autorun} to
queries). Accepting them here allows a single source to carry
them. Like @tt{runlink}, they can be given without a value.

@item

@begin{verbatim}
\\begin{gencodelink}
%   ...Prolog or ALD notebook code...
\\end{gencodelink}
@end{verbatim}

Computes a playground URL from the code within it, leaving it in
@tt{\\\\thenormalizedlink}, but without printing the code. It also
accepts a @tt{filename=<name>} option, i.e.,
@tt{\\\\begin\\{gencodelink\\}[filename=<name>]}; the options that go
into the URL (@tt{filename=}, @tt{ext=}, @tt{layout=}, etc.) are the only
ones understood here, since the code is not typeset and thus there is
nothing for the @tt{lstlistings} options to act on.

@item
@begin{verbatim}
\\geninputcodelink{<file>}
@end{verbatim}

File-based version of @tt{gencodelink}. Reads the code from
@tt{<file>}, computes a playground URL from its contents, and stores
it in @tt{\\\\thenormalizedlink} without printing the code. The
playground extension is taken from the file's own extension
automatically (so @tt{.pl} files open as Prolog and @tt{.md} files
open as ALD notebooks, regardless of @tt{\\\\setciaoplaygroundext}).

@item
@begin{verbatim}
\\codelink{<URL>}
@end{verbatim}

Used to declare a link (normally obtained from the playground with the
Share button) and load it into @tt{\\\\thenormalizedlink}.  It also
normalizes the URL escaping @tt{#}, @tt{%}, @tt{_}, etc.  Used to
declare a link before a @tt{prologrun} code area.

@item
@begin{verbatim}
\\begin{prologrun}
%   ...Prolog or ALD notebook code...
\\end{prologrun}
@end{verbatim}

Typesets the code and includes a link to run it taken from
@tt{\\\\thenormalizedlink}. I.e., the link has to be set previously with
@tt{\\\\codelink} or generated by @tt{gencodelink}/@tt{\\\\geninputcodelink}.

@item
@begin{verbatim}
\\prologinputrun[<lst-opts>]{<file>}
@end{verbatim}

File-based version of the @tt{prologrun} environment. Typesets the
code read from @tt{<file>} and includes a run button pointing to
@tt{\\\\thenormalizedlink}, which must be set beforehand with
@tt{\\\\codelink}, @tt{gencodelink}, or @tt{\\\\geninputcodelink}.

@item
@begin{verbatim}
\\runlink{<URL>}
@end{verbatim}

Takes a URL and prints a run button that takes to it. The argument can
also be @tt{\\\\thenormalizedlink}.

@item
@begin{verbatim}
\\runlinkbutton
@end{verbatim}

Prints a run button that takes to @tt{\\\\thenormalizedlink} (which
can be previously set by codelink or generated by gencodelink).

@item
@begin{verbatim}
\\setrunlinkbuttontext{<NewText>}
@end{verbatim}

Configure the text that appears inside the buttons to run code.

@item
@begin{verbatim}
\\setrunlinkbuttonbody{<NewLayout>}
@end{verbatim}

Configure the code used to generate the buttons to run code.

@end{itemize}

@subsection{Org}

Another example, in Emacs Org mode:

@includecode{append_org_simple.org}

And this is the result [exported to pdf](/playground/examples/append_org_simple.pdf).

").
