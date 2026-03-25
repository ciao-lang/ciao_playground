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

@item Click on the pencil button on the top right to edit the document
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
@href{https://ciao-lang.org/playground/?code=%25%20Try%3A%20%20%3F-%20is_in_list(X%2C%5B1%2C2%2C3%5D).%0A%0Ais_in_list(X%2C%5BX%7C_%5D).%0Ais_in_list(X%2C%5B_%7CT%5D)%20%3A-%0A%20%20%20%20%20%20is_in_list(X%2CT).}{this link}
(@em{obtained as described above}) opens the playground and loads into its
editor the following program:

@begin{verbatim}
% Try:  ?- is_in_list(X,[1,2,3]).

is_in_list(X,[X|_]).
is_in_list(X,[_|T]) :-
      is_in_list(X,T).
@end{verbatim}

And, @href{https://ciao-lang.org/playground/?code=%5Ctitle%20A%20member%20look-alike%0A%0A%60%60%60ciao%20%7Brunnable%7D%0A%3A-%20module(_%2C_).%0A%0Ais_in_list(X%2C%5BX%7C_%5D).%0Ais_in_list(X%2C%5B_%7CT%5D)%20%3A-%0A%20%20%20%20%20%20is_in_list(X%2CT).%0A%60%60%60%0ALoad%20(press%20**%3F**)%20and%20try%20for%20example%3A%0A%0A%60%60%60ciao%20%7Brunnable%7D%0A%3F-%20is_in_list(X%2C%5B1%2C2%2C3%5D).%0A%60%60%60%0A&ext=.md}{this link} (@em{also obtained as described above}) opens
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
@end{itemize}

Note: this and the rest of the formatting environments below can
take lstlistings options such as, e.g.:
@begin{verbatim}
\\begin{prolog}[basicstyle=\\ttfamily\\small,numbers=left]
  ...Prolog code...
\\end{prolog}
@end{verbatim}

@begin{itemize}

@item
@begin{verbatim}
\\prologinput[<lst-opts>]{<file>}  or  \\ciaoinput[<lst-opts>]{<file>}
@end{verbatim}

File-based versions of the @tt{prolog}/@tt{ciao} environments,
analogous to @tt{\\\\lstinputlisting}. Typeset code read from
@tt{<file>} with syntactic coloring (no run link).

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

@item
@begin{verbatim}
\\prologinputrunlink[<lst-opts>]{<file>}
@end{verbatim}

File-based version of @tt{prologrunlink}. Typesets the code read from
@tt{<file>} and includes a button to run it in the playground. The URL
is generated automatically from the file contents; the playground
extension (@tt{.pl}, @tt{.md}, etc.) is taken from the file's own
extension, so no @tt{\\\\setciaoplaygroundext} call is needed.

@item
@begin{verbatim}
\\setciaoplaygroundext{.md}
@end{verbatim}

Sets the mode the playground will be opened in
(e.g., .pl for Prolog code, .md for ALD notebooks).
Should be set correctly before any link-generating command.

@item

@begin{verbatim}
\\begin{gencodelink}
%   ...Prolog or ALD notebook code...
\\end{gencodelink}
@end{verbatim}

Computes a playground URL from the code within it, leaving it in
@tt{\\\\thenormalizedlink}, but without printing the code.

@item
@begin{verbatim}
\\geninputcodelink[<lst-opts>]{<file>}
@end{verbatim}

File-based version of @tt{gencodelink}. Reads the code from
@tt{<file>}, computes a playground URL from its contents, and stores
it in @tt{\\\\thenormalizedlink} without printing the code. The
playground extension is taken from the file's own extension
automatically (so @tt{.pl} files open as Prolog and @tt{.md} files
open as ALD notebooks, regardless of @tt{\\\\setciaoplaygroundext}).

@item
@begin{verbatim}
\\usepackage[nolinks]{prologrun}
@end{verbatim}

The nolinks option temporarily disables the computation of URLs from
code, which can sometimes be slow. This can be useful, e.g., for
rapid turnaround when making changes elsewhere in the document.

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

@item
@begin{verbatim}
\\setnolinkbuttonbody{<NewLayout>}
@end{verbatim}

Configure the code used to generate the buttons to run code when the
nolinks option is active

@end{itemize}

@subsection{Org}

Another example, in Emacs Org mode:

@includecode{append_org_simple.org}

And this is the result [exported to pdf](/playground/examples/append_org_simple.pdf).

").
