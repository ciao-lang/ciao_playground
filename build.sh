#!/bin/sh

# Helper build script for the Ciao Playground
#
# Use "FORCE_ENG_REBUILD=yes ./build.sh" to force engine rebuild.
# Use "NO_FETCH=yes ./build.sh" to disable fetching 3rd party code.
# 
# ---------------------------------------------------------------------------

# Physical directory where the script is located
_base=$(e=$0;while test -L "$e";do d=$(dirname "$e");e=$(readlink "$e");\
      cd "$d";done;cd "$(dirname "$e")";pwd -P)

set -e

# ---------------------------------------------------------------------------

ciaoroot=$_base/../.. # TODO: only works for monorepo!

has_bundle() {
    ciao info "$1" > /dev/null 2>&1
}

# TODO: unused
bundle_dir() {
    ciao info "$1" | sed -n '/src:/s/^[[:space:]]*src:[[:space:]]*//p' 
}

# ---------------------------------------------------------------------------

check_bundle() { # bundle
    if ! has_bundle "$1"; then
        cat <<EOF
ERROR: Cannot locate the '$1' bundle.

Make sure that Ciao is installed and this bundle enabled and
activated.

EOF
        exit 1
    fi
}

check_emcc() {
    if ! [ -x "$(command -v emcc)" ]; then
        cat <<EOF
ERROR: Could not find 'emcc' in the path. 

Please install and activate emscripten (>= 4.0.9):

  https://emscripten.org/docs/getting_started/downloads.html

Make sure that your installation is enabled in your current shell with:

  # (from your emsdk directory)
  source ./emsdk_env.sh

EOF
        exit 1
    fi
}

# ---------------------------------------------------------------------------
# Install ciaowasm

build_ciaowasm() {
    check_bundle ciaowasm
    check_emcc
    # (build and install ciaowasm)
    if [ x"$FORCE_ENG_REBUILD" = x"yes" ]; then # make sure engine is rebuilt
        if [ -r "$ciaoroot"/core/engine/ciaoengine_common.pl ]; then
            touch "$ciaoroot"/core/engine/ciaoengine_common.pl
            rm -rf "$ciaoroot"/build/eng/ciaoengwasm/
        else
            cat <<EOF
Cannot locate ciaoengine_common.pl
EOF
            exit 1
        fi
    fi
    ciao build --bin ciaowasm
    ciao build --grade=wasm ciaowasm
    ciao install --grade=wasm -x ciaowasm
}

# ---------------------------------------------------------------------------
# Install the playground 

build_ciao_playground() {
    check_bundle ciao_playground
    check_emcc
    # (fetch externals)
    if [ x"$NO_FETCH" = x"yes" ]; then # make sure engine is rebuilt
        true # TODO: allow npm '--prefer-offline' option
    else
        ciao custom_run ciao_playground fetch_externals
    fi
    # (build and install ciao_playground, including docs)
    ciao build --bin ciao_playground
    # rm -rf "$ciaoroot"/build/doc/ciao_playground.*
    ciao build --docs ciao_playground
    ciao install ciao_playground 
    ciao custom_run ciao_playground dist
}

# ---------------------------------------------------------------------------
# Prepare and install wasm distributions of bundles

build_bundles() {
    check_emcc

    # [[main deps]]
    # ciao install --grade=wasm core # (done with ciaowasm installation)
    ciao install --grade=wasm builder

    # [[website]]
    # rm -rf "$ciaoroot"/build/site/index.cachedoc; ciao custom_run website dist
    if has_bundle website; then
        build_website
    fi

    # [[lpdoc]]
    if has_bundle lpdoc; then
        ciao install --grade=wasm lpdoc
    fi

    # [[exfilter]]
    if has_bundle exfilter; then
        ciao install --grade=wasm exfilter
    fi

    # [[ciaopp]]
    # (switch to lite version if needed)
    if has_bundle ciaopp; then
        ciaopp_lite=`ciao configure --get-flag ciaopp:lite`
        if [ x"$ciaopp_lite" = x"no" ]; then
            echo ":: Temporarily switch to ciaopp lite version"
            ciao clean --bin ciaopp
            ciao configure ciaopp --ciaopp:lite=yes
        fi
        ciao build --bin ciaopp
        ciaopp --gen-lib-cache # update lib cache
        ciao install --grade=wasm ciaopp
        # (switch back to non-lite if needed)
        if [ x"$ciaopp_lite" = x"no" ]; then
            echo ":: Going back to non-lite ciaopp version"
            ciao clean --bin ciaopp
            ciao configure ciaopp --ciaopp:lite=no
            ciao build --bin ciaopp # recompile
            ciaopp --gen-lib-cache # update lib cache
        fi
        ciao install --grade=wasm typeslib
    fi
}

build_website() {
    ciao build --bin website
    ciao build --grade=wasm website
    ciao install --grade=wasm website
    ciao custom_run website dist
}

build_extra_bundle() {
    check_bundle "$1"
    ciao build --bin "$1"
    ciao install --grade=wasm "$1"
    # TODO: better way? this installs html files into the playground/ directory
    # TODO: both in builder/etc/publish-bundle.sh and bndls/ciao_playground/build.sh
    ciao custom_run ciao_playground dist_playground "$1"
}

# (Note: Use builder/etc/publish-bundle.sh to publish directly to ciao-lang.org)
# This will install all the bundles that contains a playground/ directory
build_extra_bundles() {
    check_bundle ciao_playground
    check_emcc
    for b in `ciao custom_run ciao_playground list_playgrounds`; do
        build_extra_bundle "$b"
    done
}

# ---------------------------------------------------------------------------

case $1 in
    "-h"|"--help") 
        cat <<EOF
See build.sh for options.
EOF
        ;;
    # (shortcuts)
    '') 
        build_ciaowasm
        build_ciao_playground
        build_bundles
        build_extra_bundles
        ;;
    extra_bundles) build_extra_bundles ;;
    # (special build rules)
    ciaowasm) shift; build_ciaowasm "$@" ;;
    ciao_playground) shift; build_ciao_playground "$@" ;;
    website) shift; build_website "$@" ;;
    *) build_extra_bundle "$@" ;;
esac


