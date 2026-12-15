#!/usr/bin/env python3
"""Run the existing exact offline tile exporter with an optional JIT noise kernel."""
import importlib.util,sys
from pathlib import Path
here=Path(__file__).resolve().parent
def load(name):
    s=importlib.util.spec_from_file_location(name.replace('-','_'),here/(name+'.py'));m=importlib.util.module_from_spec(s);sys.modules[s.name]=m;s.loader.exec_module(m);return m
def main():
    fast=load('v63-jit');export=load('v55-export');original=export.v50.load
    fast.warmup()
    def prepared(root,manifest,**options):
        r=original(root,manifest,**options)
        fast.install(r[-1])
        return r
    export.v50.load=prepared
    export.main()
if __name__=='__main__':main()
