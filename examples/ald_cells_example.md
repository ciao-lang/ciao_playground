
\title Examples of runnable cells

Plain code: 

```ciao {runnable}
:- module(_,_,[assertions]).

p(a). 
```
```ciao {runnable}
?- 
```

Plain code with tests:

```ciao {runnable}
:- module(_,_,[assertions]).

:- test p(S) => (S=a).

p(a). 
```

Plain code with tests, with focus:

```ciao {runnable}
:- module(_,_,[assertions]).

:- test p(S) => (S=a).

%! \begin{focus}
p(a). 
%! \end{focus}
```

Exercise without tests: 

```ciao {runnable}
:- module(_,_,[assertions]).

% Define p/1 so that p(a) holds.

%! \begin{hint}
p(a). 
%! \end{hint}

%! \begin{solution}
% One fact is enough:
p(a).
%! \end{solution}
```

Exercise with tests: 

```ciao {runnable}
:- module(_,_,[assertions]).

:- test p(S) => (S=a).

% Define p/1 so that p(a) holds.

%! \begin{hint}
p(a). 
%! \end{hint}

%! \begin{solution}
% One fact is enough:
p(a).
%! \end{solution}
```

Plain code with no module declaration (one is added when it is loaded): 

```ciao {runnable}
p(a). 
```

No module declaration, with a package and tests:

```ciao {runnable}
:- use_package(assertions).

:- test p(S) => (S=a).

p(a). 
```

Example with fixed module name:

```ciao {runnable}
:- module(test,_).

p(a). 
```

Runnable with filename=test.pl

```ciao  {runnable filename=test.pl}
:- module(test,_).

p(a). 
```

Runnable with filename=foo.pl

```ciao {runnable filename=foo.pl}
:- module(test,_).

p(a). 
```

# Two modules

```ciao {runnable}
:- module(m1,_).

p(a). 
```
```ciao {runnable}
:- module(m2,_).

q(b). 
```
```ciao {runnable}
?- p(X),q(Y).
```
```ciao {runnable}
?- m1:p(X),m2:q(Y).
```

# With filename (kept in the playground link)

```ciao {runnable filename=foo.pl}
:- module(foo,_).

q(b). 
```

# Selecting the layout the playground is opened in

The playground that this cell opens shows only the editor and the
toplevel, with the menus hidden (`layout=E,T menus=hidden`):

```ciao {runnable filename=bar.pl layout=E,T menus=hidden}
:- module(bar,_).

r(c).
```

# Concatenating

Three cells showing consecutive pieces of the same file, `app.pl`: the
first one declares the module, the others continue it.

```ciao {runnable filename=app.pl}
:- module(app, [app/3, len/2, rev/2]).

app([], Y, Y).
app([X|Xs], Y, [X|Zs]) :- app(Xs, Y, Zs).
```

```ciao {runnable filename=app.pl}
len([], 0).
len([_|T], N) :- len(T, N0), N is N0+1.
```

```ciao {runnable filename=app.pl}
rev([], []).
rev([X|Xs], R) :- rev(Xs, R0), app(R0, [X], R).
```

```ciao {runnable}
?- app:app(X, Y, [1,2]), app:len([a,b,c], N), app:rev([1,2,3], R).
```

# Loaded and run with the page

The cells marked `autoload` are loaded, and the queries marked
`autorun` run, when the page is loaded, in the order of the page, so
that each one can use what the cells above it define. Here, the two
parts of `nat.pl` are loaded together, once:

```ciao {runnable autoload filename=nat.pl}
:- module(nat, [nat/1, add/3]).

nat(0).
nat(s(X)) :- nat(X).
```

```ciao {runnable autoload filename=nat.pl}
add(0, Y, Y).
add(s(X), Y, s(Z)) :- add(X, Y, Z).
```

A cell with tests does what its button does: it runs the tests, and
loads the code.

```ciao {runnable autoload}
:- module(twice, [twice/2], [assertions]).

:- test twice(X, Y) : (X = 2) => (Y = 4).

twice(X, Y) :- Y is 2*X.
```

A query left waiting for more solutions is accepted when a later cell
needs to run, as when they are run by hand:

```ciao {runnable autorun}
?- twice(21, Y).
```

and the last one is left open, so that its other solutions can be asked
for with Next:

```ciao {runnable autorun}
?- add(X, Y, s(s(0))).
```
