export const splash_code_pl = `\
% Write your Prolog code here, e.g.:

app([],X,X).
app([X|L1],L2,[X|L3]) :-
     app(L1,L2,L3).

% Some things you can do: 
% - Press 'Load' and you can then type your 
%   queries in the other pane, e.g.:
%
% ?- app([1,2],[3,4],L).
% ?- app(A,B,[1,2,3,4]).
%
% - Click on the ladybug button to run the debugger.
% - Load some examples.
% - Click on the book icon to generate documentation.

% - Choose 'New->document' to start a new
%   notebook (an 'active logic document')!
`;
export const splash_code_md = `\
\\title A simple Active Logic Document

This is a sample **active logic document**: a **notebook**
containing _embedded runnable Prolog code examples_, that
can be edited, queried, shared etc. and _runs locally in
the browser, with no need for a server_.

You can use:

- **Markdown** (LPdoc flavor)
- or @bf{LPdoc commands}. 

Most importantly, you can include **runnable examples**:

\`\`\`ciao {runnable}
:- module(_,_).

app([],X,X).
app([X|L1],L2,[X|L3]) :-
     app(L1,L2,L3).
\`\`\`

You can edit the example code and click on the \`?\` sign
to load it. Then you can then **query** the examples:

\`\`\`ciao {runnable}
  ?- app([1,2],[3,4],L).
\`\`\`

\`\`\`ciao {runnable}
  ?- app(A,B,[1,2,3,4]).
\`\`\`

Some things to try **in the document**:

  - Edit the example above.
  - (Re)load it by clicking on the \`?\`.
  - Run queries in the query box. 
  - Open the example in the playground with the arrow.
  - If in presentation (fullscreen) mode, go/return to the
    editor by clicking on the small tab at the top center.

Some things to try in the **editor/playground**:

  - Edit the markdown source and click on the \`Generate and 
    preview documentation\` button. 
  - Click on the \`Toggle presentation mode\' button to toggle
    presentation mode and see just the document. You can go
    back to the editor clicking on the small tab at the top center. 
  - Use the \`Share!\` button to generate a URL that contains
    the document and which you can paste in other documents,
    send by email, publish, etc.
  - \`Save\` the document source to your computer and \`Open\`
    it at any other time.
  - Click on the \`Toggle on-the-fly\` button to see the
    document change as the markdown is changed.

See also
[**this chapter**](/ciao/build/doc/ciao_playground.html/ciao_playground_embedding.html)
of the manual and check out the
[**markdown syntax**](/ciao/build/doc/lpdoc.html/Markdown.html)
and the
[**commands for including editable and runnable examples**](/ciao/build/doc/lpdoc.html/Runnables.html)!
`;
